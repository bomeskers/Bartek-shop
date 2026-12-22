import { Button, Heading, Link, Section, Text } from "react-email"
import {
  EmailLayout,
  emailButtonStyle,
  emailHeadingStyle,
  emailMutedStyle,
  emailTextStyle,
} from "./layout"

export type EmailVerificationEmailProps = {
  verification_url: string
}

export const EmailVerificationEmail = ({
  verification_url,
}: EmailVerificationEmailProps) => (
  <EmailLayout preview="Verify your BARTEK email" align="center">
    <Heading as="h1" style={emailHeadingStyle}>
      Verify your email
    </Heading>
    <Text style={emailTextStyle}>
      Confirm this address to finish creating your BARTEK account.
    </Text>
    <Section style={{ margin: "32px 0", textAlign: "center" }}>
      <Button className="email-button" href={verification_url} style={emailButtonStyle}>
        Verify email
      </Button>
    </Section>
    <Text style={emailMutedStyle}>
      Or paste this link into your browser:{" "}
      <Link className="email-link" href={verification_url} style={{ color: "#111111" }}>
        {verification_url}
      </Link>
    </Text>
  </EmailLayout>
)

export default EmailVerificationEmail
