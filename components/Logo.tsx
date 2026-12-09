export default function Logo({ className = "" }: { className?: string }) {
  return <span className={"inline-flex items-center gap-2 font-extrabold tracking-tight " + className}><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white">K</span><span className="text-lg text-navy">Kivora<span className="text-[#f97316]">Search</span></span></span>;
}
