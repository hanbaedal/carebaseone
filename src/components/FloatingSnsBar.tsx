import { companySnsLinks, type PublicSnsKey } from "@/lib/company-sns";
import { getCompanyProfile } from "@/lib/company-profile";
import styles from "./FloatingSnsBar.module.css";

function FloatingSnsIcon({ kind }: { kind: PublicSnsKey }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {kind === "facebook" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#6FA8DC" />
          <path
            fill="#fff"
            d="M13.5 8.5h1.7V6.1c-.3 0-.9-.1-1.7-.1-1.7 0-2.9 1.1-2.9 3V11H8.5v2.6h2.1V20h2.7v-6.4h2.2l.4-2.6h-2.6V9.3c0-.7.2-1.2 1.2-1.2z"
          />
        </>
      )}
      {kind === "instagram" && (
        <>
          <defs>
            <radialGradient id="floating-sns-instagram" cx="30%" cy="107%" r="150%">
              <stop offset="0%" stopColor="#F8D7A8" />
              <stop offset="40%" stopColor="#E8A0B8" />
              <stop offset="75%" stopColor="#C98BC8" />
              <stop offset="100%" stopColor="#8FA8E8" />
            </radialGradient>
          </defs>
          <circle cx="12" cy="12" r="12" fill="url(#floating-sns-instagram)" />
          <path
            fill="none"
            stroke="#fff"
            strokeWidth="1.7"
            d="M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z"
          />
          <circle cx="17.2" cy="6.8" r="1.1" fill="#fff" />
          <rect x="5.4" y="5.4" width="13.2" height="13.2" rx="3.6" fill="none" stroke="#fff" strokeWidth="1.7" />
        </>
      )}
      {kind === "youtube" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#D27A6C" />
          <path fill="#fff" d="M10 8.5v7l6-3.5-6-3.5z" />
        </>
      )}
      {kind === "naverBlog" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#7DBFA3" />
          <path fill="#fff" d="M7.2 6.5h3.1l3.4 5.1V6.5h3.1v11h-3.1l-3.4-5.1v5.1H7.2v-11z" />
        </>
      )}
    </svg>
  );
}

export async function FloatingSnsBar() {
  const profile = await getCompanyProfile();
  const links = companySnsLinks(profile);

  if (links.length === 0) return null;

  return (
    <nav className={styles.bar} aria-label="SNS 바로가기">
      {links.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.button}
          aria-label={item.labelKo}
          title={item.labelKo}
        >
          <FloatingSnsIcon kind={item.key} />
        </a>
      ))}
    </nav>
  );
}
