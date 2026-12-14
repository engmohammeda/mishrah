import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { Icon } from "@/components/icon";
import "./globals.css";

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "مِشراح برو | البحث الذكي عن الوظائف والفرز الموثّق للموقع",
  description:
    "منصة عربية متخصصة للبحث عن الوظائف في السعودية ومتابعة إعلانات حراج الموثقة، مع عزل سير الباحثين عن عمل، وفصل موقع العمل الفعلي عن موقع المعلن، وتتبع مراحل التقديم.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={ibmArabic.variable}>
      <body>
        <SiteNav />
        <div className="app-workspace">
          <header className="workspace-header no-print">
            <div className="breadcrumb">
              <Icon name="briefcase" size={18} />
              <span>مساحتك المهنية</span>
              <span className="crumb-separator">/</span>
              <b>ابحث بوضوح، وتقدّم بثقة</b>
            </div>

            <div className="header-actions">
              <span className="source-live">
                <i className="live-dot" />
                المصدر الحي: حراج السعودية
              </span>
              <span className="header-divider" />
              <Link
                href="/saved"
                className="text-xs font-semibold text-ink hover:text-forest inline-flex items-center gap-1.5"
              >
                <Icon name="bookmark" size={15} />
                <span className="hidden sm:inline">متتبع طلباتي</span>
              </Link>
              <Link
                href="/profile"
                className="header-profile"
                aria-label="الملف الشخصي وتفضيلات المطابقة"
                title="الملف المهني"
              >
                <span className="avatar small">م</span>
              </Link>
            </div>
          </header>

          <main id="main-content" className="workspace-main">
            {children}
          </main>

          <footer className="app-footer">
            <span>
              <strong>مِشراح برو</strong> <span className="footer-dot">·</span>{" "}
              محرك فرز وتوثيق الوظائف بوضوح وشفافية.
            </span>
            <span>
              منصة مستقلة عن حراج · لا نرسل طلبات توظيف نيابةً عنك ولا نطلب أي
              رسوم.
            </span>
          </footer>
        </div>
      </body>
    </html>
  );
}
