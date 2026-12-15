import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/forms";
import { archiveRecord, deleteRecord } from "./actions";

/** Archive (writers) and delete (governors) controls for a master-data row. */
export function RowActions({
  orgId,
  table,
  id,
  name,
  archived,
  canWrite,
  canGovern,
}: {
  orgId: string;
  table: string;
  id: string;
  name: string;
  archived: boolean;
  canWrite: boolean;
  canGovern: boolean;
}) {
  return (
    <>
      {canWrite && (
        <ConfirmAction
          action={archiveRecord}
          fields={{ organization_id: orgId, table, id, restore: archived ? "1" : "0" }}
          title={archived ? `Khôi phục "${name}"?` : `Lưu trữ "${name}"?`}
          description={archived ? "Bản ghi sẽ xuất hiện lại trong danh sách chọn." : "Bản ghi ẩn khỏi danh sách chọn nhưng lịch sử giao dịch vẫn được giữ."}
          confirmLabel={archived ? "Khôi phục" : "Lưu trữ"}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`${archived ? "Khôi phục" : "Lưu trữ"} ${name}`}>
              {archived ? <ArchiveRestore /> : <Archive />}
            </Button>
          }
        />
      )}
      {canGovern && (
        <ConfirmAction
          action={deleteRecord}
          fields={{ organization_id: orgId, table, id }}
          title={`Xóa "${name}"?`}
          description="Chỉ xóa được khi chưa có giao dịch liên quan. Nếu đã có, hãy lưu trữ."
          confirmLabel="Xóa vĩnh viễn"
          destructive
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Xóa ${name}`}>
              <Trash2 />
            </Button>
          }
        />
      )}
    </>
  );
}
