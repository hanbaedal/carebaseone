import { redirect } from "next/navigation";

/** 루트(/) — 미들웨어 없이도 /ko 로 이동 */
export default function RootPage() {
  redirect("/ko");
}