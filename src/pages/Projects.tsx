import { useLanguage } from "@/hooks/useLanguage";
import { Link } from "react-router";
import "./company-home.css";

export default function Projects(){
 const {lang}=useLanguage(),ar=lang==="ar",t=(a:string,e:string)=>ar?a:e;
 const base=ar?"https://zirrtech.com/":"https://zirrtech.com/en/";
 return <main className="dzco" dir={ar?"rtl":"ltr"}>
  <div className="dz-hero"><div className="dz-bound">
   <div className="dz-label"><i/>DIGZOOM / {t("مشاريعنا","PROJECTS")}</div>
   <h1>{t("منصاتنا وأدواتنا","Our platforms and tools")}</h1>
   <p>{t("تطوّر ديجي زوم أدوات تساعد فرق المبيعات والتسويق في إدارة عملها اليومي.","We build tools for the day-to-day work of sales and marketing teams.")}</p>
  </div></div>
  <section className="dz-bound dz-space dz-project">
   <div><div className="dz-label"><i/>{t("منصة تملكها وتشغّلها ديجي زوم","OWNED AND OPERATED BY DIGZOOM")}</div>
   <h2>{t("زر للتقنية","ZIRR Tech")}</h2>
   <p>{t("ينظّم زر محادثات العملاء ويجمع تفاصيل طلباتهم ويساعد الفريق على إعداد عروض الأسعار. يمكنك استكشاف مسار الطلب ببيانات تجريبية دون ربط حساب.","ZIRR organizes customer conversations, captures order details and helps teams prepare quotes. Explore the workflow using sample data without connecting an account.")}</p></div>
   <div className="dz-resources"><a href={base}>{t("موقع زر للتقنية","ZIRR website")} ↗</a><a href={base+"channels/whatsapp/#experience"}>{t("تجربة المحادثة","Conversation demo")} ↗</a><a href={base+"trust/"}>{t("مركز الثقة والأمان","Trust Center")} ↗</a></div>
  </section>
  <section className="dz-services"><div className="dz-bound dz-space"><h2>{t("موارد التسويق","Marketing resources")}</h2><p>{t("قوالب وأدلة عملية لإعداد المحتوى والتخطيط للحملات بالعربية والإنجليزية.","Bilingual templates and guides to help you prepare content and plan campaigns.")}</p><div className="dz-actions"><Link className="dz-button" to="/freebies">{t("استعرض الموارد المجانية","Browse free resources")}</Link><Link to="/contact">{t("ناقش مشروعك معنا","Discuss a project")}</Link></div></div></section>
 </main>
}