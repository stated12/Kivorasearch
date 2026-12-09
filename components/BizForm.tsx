import Submit from "@/components/Pending";
export const CATEGORIES = ["restaurant", "retail", "services", "health", "education", "agriculture", "manufacturing", "travel", "finance", "technology", "construction", "other"];
type B = Record<string, any>;
/** Shared business detail fields. Server component; the parent supplies the <form action>. */
export default function BizFields({ b, withName = true }: { b?: B; withName?: boolean }) {
  const v = (k: string) => (b?.[k] ?? "") as string;
  return (<>
    {withName && <div><label className="label" htmlFor="name">Business name</label><input id="name" name="name" required minLength={2} maxLength={140} defaultValue={v("name")} className="input" /></div>}
    <div><label className="label" htmlFor="category">Category</label><select id="category" name="category" defaultValue={v("category") || "other"} className="input">{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
    <div><label className="label" htmlFor="description">Description</label><textarea id="description" name="description" maxLength={1500} defaultValue={v("description")} className="input" /></div>
    <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" maxLength={300} defaultValue={v("address")} className="input" /></div>
    <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="city">City</label><input id="city" name="city" maxLength={80} defaultValue={v("city")} className="input" /></div><div><label className="label" htmlFor="district">District</label><input id="district" name="district" maxLength={80} defaultValue={v("district")} className="input" /></div><div><label className="label" htmlFor="state">State</label><input id="state" name="state" maxLength={80} defaultValue={v("state")} className="input" /></div><div><label className="label" htmlFor="pincode">PIN code</label><input id="pincode" name="pincode" inputMode="numeric" maxLength={6} defaultValue={v("pincode")} className="input" /></div></div>
    <div><label className="label" htmlFor="phone">Public phone</label><input id="phone" name="phone" maxLength={20} defaultValue={v("phone")} placeholder="+91 98765 43210" className="input" /></div>
    <div><label className="label" htmlFor="email_public">Public email</label><input id="email_public" name="email_public" type="email" maxLength={120} defaultValue={v("email_public")} className="input" /></div>
    <div><label className="label" htmlFor="website">Website</label><input id="website" name="website" maxLength={200} defaultValue={v("website")} placeholder="https://" className="input" /></div>
    <div><label className="label" htmlFor="languages">Languages (comma separated)</label><input id="languages" name="languages" maxLength={120} defaultValue={Array.isArray(b?.languages) ? b!.languages.join(", ") : ""} className="input" /></div>
  </>);
}
export { Submit };
