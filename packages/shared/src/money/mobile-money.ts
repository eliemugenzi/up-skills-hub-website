/**
 * The USSD string that opens a Mobile Money (MoMo Pay) payment to a merchant
 * code, e.g. "*182*8*1*1329338#". Applicants copy it from the registration
 * form and paste it into their phone's dialler.
 */
export function mobileMoneyDialString(merchantCode: string): string {
  return `*182*8*1*${merchantCode.trim()}#`;
}
