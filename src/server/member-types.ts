import type {Achievement,AttendanceRow,Profile} from "./types";
export interface MemberCard {clubId:string;name:string;avatarUrl:string|null;joinedAt:string}
export interface Medal {id:number;title:string;raceName:string;earnedOn:string|null;earnedYear?:number|null;distance:string;imageUrl:string|null;assetId:string|null}
export interface MemberProfile extends MemberCard {
  isOwn:boolean;isDemo:boolean;avatarAssetId:string|null;instagramUrl:string;stravaUrl:string;stats:Profile["stats"];
  achievements:Achievement[];history:AttendanceRow[];sharedEvents:AttendanceRow[];medals:Medal[];
}
export interface AlbumCard {eventId:number;title:string;date:string;place:string;coverUrl:string|null;photoCount:number;isDemo:boolean}
export interface AlbumPhoto {id:number;imageUrl:string;caption:string;author:MemberCard;canDelete:boolean}
export interface Album extends AlbumCard {photos:AlbumPhoto[];page?:number;pages?:number;canUpload?:boolean}
export interface ImageInput {assetId?:string;imageUrl?:string}
