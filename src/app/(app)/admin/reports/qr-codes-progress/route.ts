import { labelStream } from "@/lib/label-stream";
export const GET = (req: Request) => labelStream(req, "karekod");
