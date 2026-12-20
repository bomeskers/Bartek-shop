import {
  Body,
  Container,
  Head,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from "react-email"
import type { ReactNode } from "react"
import { emailLogoUrl } from "../../../lib/shop-email"

type EmailLayoutProps = {
  preview: string
  children: ReactNode
  align?: "left" | "center"
}

export const EmailLayout = ({
  preview,
  children,
  align = "left",
}: EmailLayoutProps) => (
  <Html lang="en">
    <Head />
    <Preview>{preview}</Preview>
    <Body
      style={{
        backgroundColor: "#f3f4f6",
        color: "#111111",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        margin: 0,
        padding: "40px 12px",
      }}
    >
      <Container
        style={{
          backgroundColor: "#ffffff",
          margin: "0 auto",
          maxWidth: "672px",
          width: "100%",
        }}
      >
        <Section style={{ padding: "32px 24px 8px", textAlign: "center" }}>
          <Img
            src={emailLogoUrl()}
            alt="BARTEK"
            width="180"
            style={{
              display: "block",
              height: "auto",
              margin: "0 auto",
              maxWidth: "180px",
            }}
          />
        </Section>
        <Section
          style={{
            padding: "16px 24px 8px",
            textAlign: align,
          }}
        >
          {children}
        </Section>
        <Section
          style={{
            backgroundColor: "#f9fafb",
            marginTop: "32px",
            padding: "24px",
          }}
        >
          <Text
            style={{
              color: "#111111",
              fontSize: "12px",
              lineHeight: "18px",
              margin: 0,
              textAlign: "center",
            }}
          >
            If you have any questions, reply to this email.
          </Text>
          <Text
            style={{
              color: "#6b7280",
              fontSize: "12px",
              lineHeight: "18px",
              margin: "12px 0 0",
              textAlign: "center",
            }}
          >
            © {new Date().getFullYear()} BARTEK. All rights reserved.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const emailButtonStyle = {
  backgroundColor: "#111111",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "14px",
  fontWeight: 600,
  padding: "12px 32px",
  textDecoration: "none",
}

export const emailHeadingStyle = {
  color: "#111111",
  fontSize: "18px",
  fontWeight: 600,
  lineHeight: "28px",
  margin: "0 0 24px",
}

export const emailTextStyle = {
  color: "#111111",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 16px",
}

export const emailMutedStyle = {
  color: "#4b5563",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0 0 8px",
}

export const emailSectionHeadingStyle = {
  color: "#111111",
  fontSize: "16px",
  fontWeight: 600,
  lineHeight: "24px",
  margin: "0 0 8px",
}
