export interface MemberReview {quote:string;member:string;detail?:string}
/** Only the club's own photograph and approved, attributed member reviews belong here. */
export const authCommunity: {imageUrl:string|null;imageAlt:string;reviews:MemberReview[]} = {
  imageUrl:null,
  imageAlt:"7K клубын гүйгчдийн хамт олон",
  reviews:[],
};
