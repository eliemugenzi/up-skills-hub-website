/** FR-GLB-04: what the header shows for a signed-in user instead of "Login". */
export interface HeaderAccount {
  name: string;
  /** Their dashboard, or /first-login while they must still change the password. */
  dashboardHref: string;
}

export interface AccountLabels {
  menu: string;
  dashboard: string;
  logout: string;
  signedInAs: string;
}
