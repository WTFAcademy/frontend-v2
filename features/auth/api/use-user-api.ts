
import { request, TResponse } from "@/lib/request";
import { TAuthUser } from "../type";

export const getUserApi = async (signal?: AbortSignal) => {
    const response = await request.get<TResponse<TAuthUser>>(`/user/profile`, {signal});
    return response.data;
}