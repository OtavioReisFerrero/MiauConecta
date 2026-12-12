// E-mails com permissão para acessar o painel de administração.
export const ADMIN_EMAILS = ['otavioreisferrero@gmail.com', 'lizrngg@gmail.com'];

export function isAdminEmail(email?: string | null) {
  return !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
