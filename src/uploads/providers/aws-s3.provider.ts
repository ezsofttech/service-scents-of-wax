import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AwsS3Provider {
  private readonly s3Client: S3Client;

  constructor(private readonly config: ConfigService) {
    const accessKey = this.config.get<string>('AWS_ACCESS_KEY');
    const secretKey = this.config.get<string>('AWS_SECRET_KEY');
    const region = this.config.getOrThrow<string>('AWS_REGION');

    // ECS dev uses the task role. Static keys remain for local and MinIO-style setups.
    this.s3Client = new S3Client({
      region,
      ...(accessKey && secretKey
        ? {
            credentials: {
              accessKeyId: accessKey,
              secretAccessKey: secretKey,
            },
          }
        : {}),
    });
  }

  async uploadFile(
    bucket: string,
    key: string,
    file: Buffer,
    mimetype: string,
  ): Promise<void> {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: file,
        ContentType: mimetype,
      }),
    );
  }

  async deleteFile(bucket: string, key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
  }

  async listFiles(bucket: string, prefix?: string): Promise<string[]> {
    const response = await this.s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
      }),
    );

    return (response.Contents || [])
      .map((item) => item.Key)
      .filter((key): key is string => !!key);
  }

  async getPresignedUrl(
    bucket: string,
    key: string,
    expiresIn: number = 60 * 60,
  ): Promise<string> {
    return getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn },
    );
  }
}
