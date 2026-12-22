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
import { emailLogoDarkUrl, emailLogoUrl } from "../../../lib/shop-email"

type EmailLayoutProps = {
  preview: string
  children: ReactNode
  align?: "left" | "center"
}

const emailDarkModeCss = `
  :root { color-scheme: light dark; }
  .logo-dark { display: none !important; width: 0 !important; max-height: 0 !important; overflow: hidden !important; }
  @media (prefers-color-scheme: dark) {
    .email-body,
    .email-body > table,
    .email-body > table > tbody > tr > td { background-color: #0e0e0e !important; color: #f4f1ea !important; }
    .email-card { background-color: #161616 !important; }
    .email-footer { background-color: #111111 !important; }
    .email-card h1,
    .email-card h2,
    .email-card p,
    .email-card a,
    .email-footer p { color: #f4f1ea !important; }
    .email-button { background-color: #f4f1ea !important; color: #111111 !important; }
    .logo-light { display: none !important; }
    .logo-dark { display: block !important; width: 180px !important; max-height: none !important; overflow: visible !important; }
  }
  [data-ogsb] .email-body,
  [data-ogsb] .email-body > table,
  [data-ogsb] .email-body > table > tbody > tr > td { background-color: #0e0e0e !important; }
  [data-ogsb] .email-card { background-color: #161616 !important; }
  [data-ogsb] .email-footer { background-color: #111111 !important; }
  [data-ogsc] .email-card h1,
  [data-ogsc] .email-card h2,
  [data-ogsc] .email-card p,
  [data-ogsc] .email-card a,
  [data-ogsc] .email-footer p { color: #f4f1ea !important; }
  [data-ogsc] .logo-light { display: none !important; }
  [data-ogsc] .logo-dark { display: block !important; width: 180px !important; max-height: none !important; overflow: visible !important; }
  [data-ogsb] .email-button { background-color: #f4f1ea !important; color: #111111 !important; }
`

export const EmailLayout = ({
  preview,
  children,
  align = "left",
}: EmailLayoutProps) => (
  <Html lang="en">
    <Head>
      <meta name="color-scheme" content="light dark" />
      <meta name="supported-color-schemes" content="light dark" />
      <style>{emailDarkModeCss}</style>
    </Head>
    <Preview>{preview}</Preview>
    <Body
      className="email-body"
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
        className="email-card"
        style={{
          backgroundColor: "#fffffe",
          margin: "0 auto",
          maxWidth: "672px",
          width: "100%",
        }}
      >
        <Section style={{ padding: "32px 24px 8px", textAlign: "center" }}>
          <Img
            className="logo-light"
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
          <Section
            className="logo-dark"
            style={{
              display: "none",
              width: 0,
              maxHeight: 0,
              overflow: "hidden",
            }}
          >
            <Img
              src={emailLogoDarkUrl()}
              alt=""
              width="180"
              style={{
                display: "block",
                height: "auto",
                margin: "0 auto",
                maxWidth: "180px",
              }}
            />
          </Section>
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
          className="email-footer"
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
