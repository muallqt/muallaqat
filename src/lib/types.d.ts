// أنواع البيانات المشتركة (للتوضيح ولمساعدة المحرر فقط — لا تؤثر على الموقع)

export type Design = {
  boardId: string | null;
  /** رمز الصورة ← معرّف الحجم، مثل { "ST-07": "large" } */
  items: Record<string, string>;
  /** معرّف الحجم ← عدد الصور الخاصة، مثل { "small": 2 } */
  ownPhotos: Record<string, number>;
};

export type Member = { id: string; name: string; design: Design };

export type Order = {
  mode: 'single' | 'group';
  members: Member[];
  activeId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
};

export type Invite = { memberName: string; fromName: string; boardId: string | null };
