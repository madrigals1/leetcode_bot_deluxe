import type { LbContext } from "@/utils/context";
import { assertAuth } from "@/utils/chat";
import type { CallbackResponse } from "@/callback/types";
import type { TextResponse, PhotoResponse } from "@/command/types";
import { CommandRegistry } from "@/command/registry";
import { parseArgs } from "@/command/utils";
import { dispatchResponse } from "@/command/response/dispatch";

export async function dispatchCallbackResponse(
  lbCtx: LbContext,
  response: CallbackResponse,
) {
  const callbackMessage = lbCtx.ctx.callbackQuery?.message;
  const isPhotoMessage = Boolean(callbackMessage && "photo" in callbackMessage);
  const editReply = (text: string, options?: object) =>
    isPhotoMessage
      ? lbCtx.reply(text, options)
      : lbCtx.editMessageText(text, options);
  const editPhoto = (photo: string, options?: object) =>
    lbCtx.editPhoto(photo, options);

  switch (response.type) {
    case "editText": {
      const cmdResponse: TextResponse = {
        type: "text",
        text: response.text,
        buttons: response.buttons,
      };
      return dispatchResponse(lbCtx, cmdResponse, editReply, editPhoto);
    }
    case "editPhoto": {
      const cmdResponse: PhotoResponse = {
        type: "photo",
        photo: response.photo,
        caption: response.caption,
        buttons: response.buttons,
      };
      return dispatchResponse(lbCtx, cmdResponse, editReply, editPhoto);
    }
    case "commandRedirect": {
      const parts = response.command.split(/\s+/);
      const cmdName = parts[0];
      const cmd = CommandRegistry.findByName(cmdName);

      if (!cmd) {
        return;
      }

      await assertAuth(lbCtx.ctx, cmd);

      const args = cmd.args ? parseArgs(response.command, cmd.args) : {};

      const result = await cmd.originalFn(lbCtx, args);
      return dispatchResponse(lbCtx, result, editReply, editPhoto);
    }
  }
}
