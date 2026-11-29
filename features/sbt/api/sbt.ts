import { parseMintQuote } from "../mint-amount";
import request from "@/lib/request";

export const getSbtMintSign = async (courseId: number, nonce: number) => {
    const data = {
        nonce,
        course_id: courseId,
    }
    return request.post(`/sbt/token`, data, {transformResponse: [parseMintQuote]}).then((res) => res.data);
}
