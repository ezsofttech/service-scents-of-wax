export interface IFlatCategory {
  id: string;
  name: string;
  slug: string;
  photo: string | null;
  parentId: string | null;
  sortOrder: number;
  level: number;
}
