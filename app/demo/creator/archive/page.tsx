import { ArchiveList } from "@/components/app/lists";
import { archiveRows } from "@/lib/demo/creator";

export default function DemoArchive() {
  return <ArchiveList rows={archiveRows()} />;
}
