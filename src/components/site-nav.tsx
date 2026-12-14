"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "./icon";

const links: { href: string; label: string; sub: string; icon: IconName }[] = [
  {
    href: "/",
    label: "البحث عن وظائف",
    sub: "محرك الفرز الموثّق",
    icon: "search",
  },
  {
    href: "/scan",
    label: "الجلب الحي والمصفوفة",
    sub: "بحث فوري في حراج",
    icon: "compass",
  },
  {
    href: "/saved",
    label: "متتبع طلباتي",
    sub: "المحفوظات والمقابلات",
    icon: "bookmark",
  },
  {
    href: "/outreach",
    label: "رسائل التقديم الذكية",
    sub: "قوالب واتساب جاهزة",
    icon: "message",
  },
  {
    href: "/coverage",
    label: "سجل التحقق والتغطية",
    sub: "شفافية الفرز والمصدر",
    icon: "chart",
  },
];

export function SiteNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="mobile-topbar no-print">
        <Link href="/" className="brand">
          <span className="brand-symbol">م</span>
          <b>
            مِشراح<span>منصة البحث الذكي عن الوظائف</span>
          </b>
        </Link>
        <button
          type="button"
          className="icon-button"
          onClick={() => setOpen(!open)}
          aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}
          aria-expanded={open}
        >
          <Icon name={open ? "close" : "list"} />
        </button>
      </div>

      {open && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={() => setOpen(false)}
          aria-label="إغلاق القائمة"
        />
      )}

      <aside className={`sidebar no-print ${open ? "is-open" : ""}`}>
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-symbol">م</span>
          <b>
            مِشراح<span>بحث أوضح، خطوة أقرب</span>
          </b>
          <span className="brand-small">برو</span>
        </Link>

        <div className="sidebar-caption">مسار الباحث عن عمل</div>

        <nav className="side-links" aria-label="التنقل الرئيسي">
          {links.map((item) => {
            const active =
              item.href === "/"
                ? path === "/" || path.startsWith("/opportunities")
                : path.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`side-link ${active ? "active" : ""}`}
              >
                <Icon name={item.icon} size={18} />
                <div className="flex flex-col">
                  <span>{item.label}</span>
                  <small className="text-[10px] opacity-75 font-normal">
                    {item.sub}
                  </small>
                </div>
                {active && <span className="active-dot" />}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-divider" />

        <div className="sidebar-rules">
          <span>
            <i className="live-dot" />
            عزل إعلانات الباحثين عن عمل
          </span>
          <span>
            <Icon name="pin" size={14} />
            فصل مقر العمل عن موقع المعلن
          </span>
          <span>
            <Icon name="shield" size={14} />
            رصد تحذيرات الرسوم والاحتيال
          </span>
        </div>

        <div className="sidebar-help">
          <span className="help-symbol">
            <Icon name="shield" size={18} />
          </span>
          <h3>تقدّم بوعي وأمان</h3>
          <p>
            لا تدفع أي رسوم توظيف أو ملف، ولا تشارك رموز نفاذ أو أبشر مع أي
            معلن.
          </p>
          <Link href="/outreach#safety" onClick={() => setOpen(false)}>
            <span>إرشادات الأمان الوظيفي</span>
            <Icon name="arrow" size={13} />
          </Link>
        </div>

        <div className="sidebar-bottom">
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className={`profile-link ${path === "/profile" ? "active" : ""}`}
          >
            <span className="avatar">م</span>
            <div>
              <b>ملفي وتفضيلات المطابقة</b>
              <small>اضبط تخصصاتك وراتبك المستهدف</small>
            </div>
            <Icon name="sliders" size={15} />
          </Link>
        </div>
      </aside>
    </>
  );
}
