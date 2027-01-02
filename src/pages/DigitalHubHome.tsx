import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  LayoutDashboard, BarChart3, MessagesSquare, ShoppingCart,
} from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSupabaseProducts } from "@/hooks/useSupabaseProducts";
import { useCart } from "@/hooks/useCart";
import { productDescription, productTitle } from "@/lib/i18n";
import "./company-home.css";
import { toast } from "sonner";

export default function DigitalHubHome() {
  const catalog = useSupabaseProducts();
  return <StorefrontView {...catalog} />;
}

export function StorefrontView({products, loading}: Pick<ReturnType<typeof useSupabaseProducts>, 'products' | 'categories' | 'loading'>) {
  const { lang } = useLanguage();
  const ar = lang === "ar";
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const { addToCart } = useCart();
  const [step, setStep] = useState(0);
  const t = (a:string,e:string) => ar ? a : e;
  const base = ar ? 'https://zirrtech.com/' : 'https://zirrtech.com/en/';
  const scenes = [
    [t("الاستفسار","Inquiry"),t("أحتاج ٤ حوامل شاشات لمكتبنا.","We need four monitor stands for our office."),t("في أي مدينة يقع المكتب؟ سأتحقق من التوفر والتوصيل.","Which city is your office in? I’ll check availability and delivery."),t("بانتظار المدينة","Waiting for location")],
    [t("عرض السعر","Quote"),t("المكتب في الرياض. أرسلوا عرضًا رسميًا.","Riyadh. Could we get a formal quote?"),t("سجّلت الكمية والمدينة. سيراجع الفريق السعر ورسوم التوصيل قبل إرسال العرض.","I’ve recorded the quantity and city. Our team will review pricing and delivery before sending the quote."),t("للمراجعة","Review requested")],
    [t("التحويل","Handoff"),t("أرغب بمناقشة موعد التوريد مع المبيعات.","Can I discuss the delivery date with sales?"),t("سأحوّل طلبك لفريق المبيعات مع تفاصيل الكمية والمدينة.","I’ll pass your request to sales with the quantity and delivery city."),t("لدى فريق المبيعات","With sales")]
  ];
  const services=[
    [t("إدارة الموقع والمتجر","Website operations"),t("نحدّث صفحات المنتجات والأسعار والعروض ونراجع رحلة الزائر حتى طلب الخدمة.","We maintain listings, pricing and offers, then check the path from landing page to inquiry."),"/marketing"],
    [t("المحتوى والتسويق","Content and marketing"),t("نخطط للمحتوى ونصمّم منشورات الحملة ونراجع نتائجها معك.","We plan your editorial calendar, create campaign assets and review performance with you."),"/marketing#work"],
    [t("أتمتة المحادثات","Customer conversations"),t("شاهد كيف ينظّم زر الاستفسارات ويجهز مسودات العروض ويحوّل الطلب لفريقك.","See how ZIRR organizes inquiries, prepares draft quotes and hands requests to your team."),base+"channels/whatsapp/#experience"]
  ];
  const add = (product: (typeof products)[0]) => {
    addToCart(product as any);
    toast.success(t("تمت الإضافة إلى السلة","Added to cart"));
  };
  return <main className="dzco" dir={ar?"rtl":"ltr"}>
    <div className="dz-hero" id="departments">
      <div className="dz-bound dz-pair">
        <div>
          <div className="dz-label"><i/>{t("ديجي زوم   /   شركة تقنية مسجّلة في وايومنغ، أمريكا","DIGZOOM   /   WYOMING, USA")}</div>
          <h1>{t("ندير موقعك.","We run your site.")}<br/><span>{t("وننظّم محادثات عملائك.","You stay close to customers.")}</span></h1>
          <p>{t("نجمع إدارة المواقع والتسويق مع منصة زر للتقنية حتى يتابع فريقك كل طلب من أول سؤال إلى عرض السعر.","DigZoom combines website management and marketing with ZIRR Tech, our platform for tracking customer requests from first question to quote.")}</p>
          <div className="dz-actions"><Link className="dz-button" to="/contact">{t("ناقش مشروعك معنا","Discuss your project")} <Arrow size={18}/></Link><a href="#projects">{t("تعرّف على زر","Meet ZIRR Tech")} ↓</a></div>
        </div>
        <div className="dz-preview">
          <div className="dz-top"><strong dir="ltr">ZIRR<span>.</span></strong><small>{t("مثال تفاعلي · دون إرسال","Interactive example · No sending")}</small></div>
          <div className="dz-switch">{scenes.map(([name],i)=><button key={i} type="button" aria-pressed={step===i} onClick={()=>setStep(i)}>{name}</button>)}</div>
          <div className="dz-messages" aria-live="polite">
            <div className="dz-request">{scenes[step][1]}</div>
            <div className="dz-answer"><b>{t("خالد · المبيعات","Khalid · Sales")}</b>{scenes[step][2]}</div>
          </div>
          <div className="dz-status"><span>{t("حالة الطلب","Request status")}</span><b>{scenes[step][3]}</b></div>
        </div>
      </div>
    </div>
    <section className="dz-bound dz-space" id="projects">
      <div className="dz-label"><i/>{t("مشاريع الشركة","OUR PRODUCTS")}</div>
      <div className="dz-project"><div><h2>{t("زر للتقنية","ZIRR Tech")}</h2>
        <p>{t("منصة نملكها ونشغّلها لمساعدة فرق المبيعات والدعم على توزيع المحادثات ومتابعة الطلبات. جرّب السيناريوهات ببيانات نموذجية قبل ربط أي قناة.","Our customer operations platform helps sales and support teams route conversations and follow up on requests. Try a sample workflow before connecting a channel.")}</p>
        <div className="dz-actions"><a className="dz-button" href={base}>{t("استكشف المنصة","Explore ZIRR")} <Arrow size={18}/></a><a href={base+"trust/"}>{t("مركز الثقة والأمان","Trust Center")}</a></div></div>
        <ol>{[t("تحديد طلب العميل","Capture the customer’s request"),t("مراجعة السعر والتوفر","Review price and availability"),t("إسناد المتابعة إلى موظف","Assign the follow-up")].map((x,i)=><li key={i}><span>0{i+1}</span>{x}</li>)}</ol>
      </div>
    </section>
    <section className="dz-services"><div className="dz-bound dz-space">
      <h2>{t("ما الذي يحتاجه فريقك؟","Where can we help?")}</h2>
      <div className="dz-three">{services.map(([name,desc,url],i)=>{const Icon=[LayoutDashboard,BarChart3,MessagesSquare][i];return <a key={i} href={url}><Icon size={30}/><h3>{name}</h3><p>{desc}</p><b>{i===2?t("جرّب المحادثة","Try the demo"):t("استعرض الخدمة","View service")} <Arrow size={16}/></b></a>})}</div>
    </div></section>
    <section className="dz-bound dz-space dz-project"><div><div className="dz-label"><i/>{t("طريقة العمل","HOW WE WORK")}</div><h2>{t("من طلبك إلى التسليم","From brief to delivery")}</h2><p>{t("نراجع موقعك وهدفك، ثم نحدد نطاق العمل والتكلفة قبل البدء. بعد موافقتك ننفّذ ونعرض النتائج لمراجعتها معك.","We review your site and goals, agree on scope and cost, then implement the work after approval and walk you through the results.")}</p><div className="dz-actions"><Link className="dz-button" to="/contact">{t("اطلب عرض سعر","Request a quote")} <Arrow size={18}/></Link></div></div>
      <div className="dz-resources">{[["/freebies",t("أدوات وقوالب مجانية","Free tools and templates")],["/partners",t("قدّم منتجك للمراجعة","Submit a product for review")],["/about",t("عن ديجي زوم","About DigZoom")],["/trust-security",t("الثقة والأمان","Trust and security")]].map(([url,label])=><Link key={url} to={url}>{label}<Arrow size={18}/></Link>)}</div>
    </section>
    {products.length>0 && <ProductSection ar={ar} title={t("منتجات رقمية","Digital products")} subtitle={t("المنتجات المتاحة حاليًا","Currently available")} products={products.slice(0,8)} loading={loading} add={add} lang={lang}/>}
  </main>;
}

function ProductSection({ ar, title, subtitle, products, loading, add, lang, icon }: { ar: boolean; title: string; subtitle: string; products: any[]; loading: boolean; add: (product: any) => void; lang: string; icon?: ReactNode }) {
  return (
    <section className="bg-white"><div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2">{icon}<h2 className="text-3xl font-black md:text-5xl">{title}</h2></div>
          <p className="mt-3 text-slate-500">{subtitle}</p>
        </div>
        <Link to="/shop" className="inline-flex items-center gap-2 font-bold text-blue-600">{ar ? "عرض الكل" : "View all"}<ArrowRight className="h-4 w-4" /></Link>
      </div>
      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{[0,1,2,3,4,5].map(i => <div key={i} className="h-64 animate-pulse rounded-3xl bg-slate-100" />)}</div>
      ) : products.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-[#f8fafc] px-6 py-14 text-center text-slate-500">{ar ? "استكشف القسم لمعرفة أحدث المنتجات." : "Explore the section for the latest products."}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{products.map(product => <ProductCard key={product.id} product={product} ar={ar} lang={lang} add={add} />)}</div>
      )}
    </div></section>
  );
}

function ProductCard({ product, ar, lang, add, compact = false }: { product: any; ar: boolean; lang: string; add: (product: any) => void; compact?: boolean }) {
  const hasDiscount = typeof product.original_price === "number" && product.original_price > product.price;
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl">
      <Link to={`/product/${product.id}`} className="relative block overflow-hidden bg-slate-100">
        <img src={product.image_url || "/images/placeholder.jpg"} alt={productTitle(product, lang)} loading="lazy" className={`w-full object-cover transition duration-500 group-hover:scale-105 ${compact ? "aspect-[16/10]" : "aspect-square"}`} />
        {hasDiscount && <span className="absolute start-3 top-3 rounded-full bg-fuchsia-600 px-2.5 py-1 text-[10px] font-black text-white">{ar ? "خصم" : "SALE"}</span>}
      </Link>
      <div className="p-3 md:p-4">
        <Link to={`/product/${product.id}`}><h3 className="min-h-10 line-clamp-2 text-sm font-black transition group-hover:text-blue-600">{productTitle(product, lang)}</h3></Link>
        {!compact && <p className="mt-2 min-h-8 line-clamp-2 text-xs text-slate-500">{productDescription(product, lang)}</p>}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <strong className="text-base">{product.price} {ar ? "ر.س" : "SAR"}</strong>
            {hasDiscount && <div className="text-xs text-slate-500 line-through">{product.original_price} {ar ? "ر.س" : "SAR"}</div>}
          </div>
          <button onClick={() => add(product)} aria-label={ar ? "أضف إلى السلة" : "Add to cart"} className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 transition hover:brightness-110"><ShoppingCart className="h-4 w-4" /></button>
        </div>
      </div>
    </article>
  );
}

