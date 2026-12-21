import { BrandsList } from "@/components/app/lists";
import { brandRows } from "@/lib/demo/creator";

export default function DemoBrands() {
  return <BrandsList rows={brandRows()} />;
}
