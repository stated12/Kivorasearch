export const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/");
