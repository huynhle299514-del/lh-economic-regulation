import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Short-lived signed URL; storage RLS checks membership on the org folder.
export async function GET(request: NextRequest, { params }: { params: Promise<{ org: string; id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("storage_path, external_url").eq("id", id).maybeSingle();
  if (!doc) return new NextResponse("Không tìm thấy tài liệu", { status: 404 });
  if (doc.external_url && !doc.storage_path) return NextResponse.redirect(doc.external_url);
  if (!doc.storage_path) return new NextResponse("Tài liệu không có tệp đính kèm", { status: 404 });
  const { data, error } = await supabase.storage.from("evidence").createSignedUrl(doc.storage_path, 60, { download: true });
  if (error || !data) return new NextResponse("Không thể tạo liên kết tải", { status: 403 });
  return NextResponse.redirect(data.signedUrl);
}
