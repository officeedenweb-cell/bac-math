/* eslint-disable @next/next/no-img-element -- tiny static logos; next/image adds nothing in the admin */
import Link from "next/link";

/** Login page logo: the site's logo with the admin's own name under it. */
export function BrandLogo() {
  return (
    <div className="bm-brand-logo">
      <img src="/logo.png" alt="" width={72} height={72} />
      <div>
        <span className="bm-brand-logo__name">
          BAC<span>math</span>
        </span>
        <span className="bm-brand-logo__sub">Tanári felület</span>
      </div>
    </div>
  );
}

/** Top-left icon in the navigation. */
export function BrandIcon() {
  return <img src="/logo-mark.png" alt="BACmath" width={28} height={28} className="bm-brand-icon" />;
}

/** Shown above the login form: who this login is for. */
export function LoginNote() {
  return (
    <p className="bm-login-note">
      Belépés tanároknak és adminisztrátoroknak. Diákként a{" "}
      <Link href="/belepes">weboldalon lépj be</Link>.
    </p>
  );
}

/** Sidebar link to the public site. */
export function SiteNavLink() {
  return (
    <a href="/" target="_blank" rel="noreferrer" className="bm-nav-link bm-nav-link--quiet">
      <span aria-hidden>↗</span> Weboldal megnyitása
    </a>
  );
}
