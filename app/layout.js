import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
});

export const metadata = {
  title: "Practice Room",
  description: "Practise speaking your answers out loud and get honest feedback.",
  applicationName: "Practice Room",
  appleWebApp: { title: "Practice Room", statusBarStyle: "black-translucent" },
};

export const viewport = { themeColor: "#0a0a0b" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        {children}
        <footer className="site-footer">
          <div className="footer-inner">
            <div className="author-note">
              <span className="author-avatar" aria-hidden="true">LK</span>
              <div className="author-bubble">
                <p className="author-name">Lakshay Kumar</p>
                <p>
                  Hi there. I am Lakshay, a senior full stack developer at smartData Enterprises in Nagpur. I built
                  Practice Room so anyone can rehearse interview answers out loud and get honest, specific feedback,
                  the kind I look for when I interview candidates myself.
                </p>
                <p>
                  For over 3 years I have built healthcare web apps with .NET Core, Angular, React and SQL Server. I lead
                  small teams, review code, mentor juniors and take part in hiring interviews at my company. In 2024
                  smartData gave me its Best Engineer award for my work on Microsoft technologies.
                </p>
                <p>This site is free, with no login and no ads.</p>
                <p>Thanks for stopping by. If it helps you, I would love to hear about it.</p>
                <p className="author-links">
                  <a href="https://lakshaykumar-dev.github.io/resume/" target="_blank" rel="noopener noreferrer">
                    <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2"
                      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" />
                    </svg>
                    Read more about me
                  </a>
                  <a href="https://www.linkedin.com/in/lakshay-kumar-454264194/" target="_blank" rel="noopener noreferrer">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
                    </svg>
                    Connect on LinkedIn
                  </a>
                </p>
              </div>
            </div>
            <div className="footer-bottom">
              <span className="brand-wordmark small" translate="no">
                Practice<span>Room</span>
              </span>
              <p className="author-credit">Developed by Lakshay Kumar</p>
            </div>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
