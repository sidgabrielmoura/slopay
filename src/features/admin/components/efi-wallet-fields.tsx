import { Input } from "@/components/ui/input";

export function EfiWalletFields({ id, sandbox, invalidField, errorId }: {
  id: string; sandbox?: boolean; invalidField?: string; errorId?: string;
}) {
  function invalid(field: string) {
    return invalidField === field ? { "aria-invalid": true, "aria-describedby": errorId } : undefined;
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <label htmlFor={id + "-client-id"} className="text-sm font-medium">Client ID</label>
        <Input id={id + "-client-id"} name="clientId" required maxLength={256} spellCheck={false} autoComplete="off" {...invalid("clientId")} />
      </div>
      <div className="grid gap-2">
        <label htmlFor={id + "-client-secret"} className="text-sm font-medium">Client Secret</label>
        <Input id={id + "-client-secret"} name="clientSecret" type="password" required maxLength={256} autoComplete="new-password" {...invalid("clientSecret")} />
      </div>
      <div className="grid gap-2">
        <label htmlFor={id + "-certificate"} className="text-sm font-medium">
          {sandbox ? "Certificado Pix de Homologação" : "Certificado Pix de produção"}
        </label>
        <Input id={id + "-certificate"} name="certificate" type="file" accept=".p12,.pfx" required className="h-auto min-h-11" {...invalid("certificate")} />
      </div>
      <div className="grid gap-2">
        <label htmlFor={id + "-certificate-password"} className="text-sm font-medium">Senha do certificado (se houver)</label>
        <Input id={id + "-certificate-password"} name="certificatePassword" type="password" maxLength={256} autoComplete="new-password" {...invalid("certificatePassword")} />
      </div>
    </div>
  );
}
