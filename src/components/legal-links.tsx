import { Link } from "@tanstack/react-router";

export function LegalAgreement() {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground">
      By continuing, you agree to Rowbird's <Link to="/terms" className="team-link">Terms of Service</Link> and <Link to="/privacy" className="team-link">Privacy Policy</Link>.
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