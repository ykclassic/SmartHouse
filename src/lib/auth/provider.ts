import "server-only";
import type {AuthenticationProvider} from "./principal";
export function getAuthenticationProvider():AuthenticationProvider{throw new Error("AUTH_PROVIDER_NOT_CONFIGURED: select and configure an identity provider before enabling protected routes.");}