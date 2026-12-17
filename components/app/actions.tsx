"use client";

import { createContext, useContext } from "react";
import { addDeliverables, cancelDeal, deleteDeliverable, moveDeal, moveDeliverable, requestRevision, updateBrand, updateDeal, updateDeliverable } from "@/app/app/_actions/deals";
import { deleteDraftInvoice, issueInvoice, payableInvoices, recordPayment, saveContractDraft, sendContract, saveInvoiceDraft, undoPaid, voidInvoice } from "@/app/app/_actions/docs";
import { blockDay, markNotificationsRead, saveUpi, unblockDay } from "@/app/app/_actions/settings";
import { createDeal } from "@/app/app/actions";

/** The server actions screens call. /app uses these; /demo swaps in stubs that ask the visitor to sign up. */
export const realActions = {
  addDeliverables, cancelDeal, deleteDeliverable, moveDeal, moveDeliverable, requestRevision, updateBrand, updateDeal, updateDeliverable,
  deleteDraftInvoice, issueInvoice, payableInvoices, recordPayment, saveContractDraft, sendContract, saveInvoiceDraft, undoPaid, voidInvoice,
  markNotificationsRead, saveUpi, createDeal, blockDay, unblockDay,
};
export type Actions = typeof realActions;

const ActionsContext = createContext<Actions>(realActions);
export const ActionsProvider = ActionsContext.Provider;
export const useActions = () => useContext(ActionsContext);
