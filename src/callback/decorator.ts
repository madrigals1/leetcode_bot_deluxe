import type { Context } from "grammy";
import { LbContext } from "@/utils/context";
import { CallbackRegistry } from "./registry";
import { dispatchCallbackResponse } from "./response/dispatch";
import type { CallbackOptions, CallbackResponse } from "./types";

export function callback(options: CallbackOptions) {
  return (
    _target: object,
    _propertyKey: string,
    descriptor: PropertyDescriptor,
  ) => {
    CallbackRegistry.addCallback({
      ...options,
      handler: async (ctx: Context) => {
        const lbCtx = new LbContext(ctx);
        const response: CallbackResponse = await descriptor.value(lbCtx);
        await dispatchCallbackResponse(lbCtx, response);
        await lbCtx.answerCallbackQuery();
      },
    });
  };
}
