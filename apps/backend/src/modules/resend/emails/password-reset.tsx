import { Button, Heading, Section, Text } from "react-email"
import {
  EmailLayout,
  emailButtonStyle,
  emailHeadingStyle,
  emailTextStyle,
} from "./layout"

export type PasswordResetEmailProps = {
  reset_url: string
}

export const PasswordResetEmail = ({ reset_url }: PasswordResetEmailProps) => (
  <EmailLayout preview="Reset your BARTEK password" align="center">
    <Heading as="h1" style={emailHeadingStyle}>
      You have submitted a password change request.
    </Heading>
    <Section style={{ margin: "32px 0", textAlign: "center" }}>
      <Button className="email-button" href={reset_url} style={emailButtonStyle}>
        Reset password
      </Button>
    </Section>
    <Text style={emailTextStyle}>
      If you did not request a password reset, you can safely ignore this email.
    </Text>
  </EmailLayout>
)

export default PasswordResetEmail
