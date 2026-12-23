import { Module } from "@medusajs/framework/utils"
import MailchimpModuleService from "./service"

export const MAILCHIMP_MODULE = "mailchimp"

export default Module(MAILCHIMP_MODULE, {
  service: MailchimpModuleService,
})
