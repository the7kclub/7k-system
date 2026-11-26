// Shapes both sides share. Types only — safe to import anywhere.
export interface User {
  id    : number;
  email : string;
  name  : string;
  role  : "admin" | "user";
}
