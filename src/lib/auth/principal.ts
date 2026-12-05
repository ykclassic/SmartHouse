export type AuthenticatedPrincipal=Readonly<{subject:string;issuer:string}>;
export interface AuthenticationProvider{authenticate(request:Request):Promise<AuthenticatedPrincipal|null>}