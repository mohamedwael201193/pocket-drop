// The plain v5.2 block of /api/stats (`summary`): read by the landing strip and the /judges panel.
export interface V52 {
  linksFunded: string; linksPaid: string; heldNow: string | null; reconciles: boolean | null;
  outsideClaims: number; qorexClaims: number; pqChecks: number; poolPaid: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- API payload read field by field */
/** The plain v5.2 block of /api/stats, read defensively; null when absent or malformed. */
export const v52Of = (m: any): V52 | null => {
  const e = m?.escrow?.links;
  if (!m || m.label !== 'LIVE' || !e || typeof e.funded !== 'string') return null;
  return {
    linksFunded: e.funded, linksPaid: String(e.paidToRecipients ?? '0'), heldNow: typeof e.heldNow === 'string' ? e.heldNow : null, reconciles: typeof e.reconciles === 'boolean' ? e.reconciles : null,
    outsideClaims: Number(m.outsideLinkClaims?.count ?? 0), qorexClaims: Number(m.qorexAppClaims?.count ?? 0), pqChecks: Number(m.postQuantum?.onChainChecksPassed ?? 0), poolPaid: String(m.escrow?.pools?.paidToClaimers ?? '0'),
  };
};
/* eslint-enable @typescript-eslint/no-explicit-any */
