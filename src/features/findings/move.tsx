"use client";

import { ChevronLeft, ChevronRight, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmAction, InlineAction, TextField } from "@/components/forms";
import { FINDING_STEPS, findingStatus } from "@/lib/labels";
import { moveFinding } from "./actions";

export function FindingMoveButtons({
  orgId,
  id,
  status,
  compact,
  canGovern,
}: {
  orgId: string;
  id: string;
  status: string;
  compact?: boolean;
  canGovern: boolean;
}) {
  const i = FINDING_STEPS.indexOf(status as (typeof FINDING_STEPS)[number]);
  const next = FINDING_STEPS[i + 1];
  const prev = FINDING_STEPS[i - 1];
  const needsGovern = (s?: string) => s === "approved" || s === "verified" || s === "closed";
  const fields = { organization_id: orgId, id };
  return (
    <div className="flex flex-wrap items-center gap-1">
      {prev && status !== "closed" && (
        <InlineAction action={moveFinding} fields={{ ...fields, status: prev }} variant="ghost" size="sm" title={`Trả về: ${findingStatus[prev].vi}`}>
          <ChevronLeft /> {!compact && findingStatus[prev].vi}
        </InlineAction>
      )}
      {next && next !== "closed" && (!needsGovern(next) || canGovern) && (
        <InlineAction action={moveFinding} fields={{ ...fields, status: next }} variant={compact ? "outline" : "default"} size="sm" title={`Chuyển sang: ${findingStatus[next].vi}`}>
          {compact ? "" : "Chuyển sang "}
          {findingStatus[next].vi} <ChevronRight />
        </InlineAction>
      )}
      {status !== "closed" && canGovern && (
        <ConfirmAction
          action={moveFinding}
          fields={{ ...fields, status: "closed" }}
          title="Đóng phát hiện"
          description={status === "verified" ? "Phát hiện đã được kiểm chứng sẽ được đóng." : "Phát hiện chưa được kiểm chứng. Hãy ghi rõ lý do đóng (VD: không còn đúng, đã xác định là sai)."}
          confirmLabel="Đóng phát hiện"
          trigger={
            <Button variant="ghost" size="sm" title="Đóng phát hiện">
              <XCircle /> {!compact && "Đóng"}
            </Button>
          }
        >
          <TextField name="status_note" label="Ghi chú khi đóng" multiline required={status !== "verified"} />
        </ConfirmAction>
      )}
      {status === "closed" && canGovern && (
        <InlineAction action={moveFinding} fields={{ ...fields, status: "detected" }} variant="ghost" size="sm">
          Mở lại
        </InlineAction>
      )}
      {next && needsGovern(next) && !canGovern && next !== "closed" && (
        <span className="text-xs text-muted-foreground">Cần Chủ sở hữu/Quản trị viên để chuyển sang “{findingStatus[next].vi}”.</span>
      )}
    </div>
  );
}
