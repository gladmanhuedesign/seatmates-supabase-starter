import { Link } from "@tanstack/react-router";

export function LegalAgreement() {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      By continuing, you agree to Rowbird's <Link to="/terms" className="text-primary underline underline-offset-2">Terms of Service</Link> and <Link to="/privacy" className="text-primary underline underline-offset-2">Privacy Policy</Link>.
    </p>
  );
}

export function LegalLinks() {
  return (
    <p className="mt-6 text-center text-xs text-muted-foreground">
      <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">Terms</Link>
      {" · "}
      <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy</Link>
    </p>
  );
}