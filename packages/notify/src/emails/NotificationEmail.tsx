import { Body, Container, Head, Heading, Html, Link, Preview, Text } from "@react-email/components"

interface NotificationEmailProps {
  subject: string
  content: string
  userName?: string
  actionUrl?: string
  ctaText?: string
  ctaLink?: string
}

export const NotificationEmail = ({ subject, content, userName, actionUrl, ctaText, ctaLink }: NotificationEmailProps) => (
  <Html>
    <Head />
    <Preview>{subject}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Kontinue</Heading>

        {userName && <Text style={text}>Hi {userName},</Text>}

        <Text style={text}>{content}</Text>

        {/* Priority: Use CTA button if available, otherwise fallback to action URL */}
        {ctaText && ctaLink ? (
          <Link href={ctaLink} style={button}>
            {ctaText}
          </Link>
        ) : actionUrl ? (
          <Link href={actionUrl} style={button}>
            View in Kontinue
          </Link>
        ) : null}

        <Text style={footer}>
          This email was sent from Kontinue. If you no longer wish to receive these notifications, you can update your
          preferences in the app.
        </Text>
      </Container>
    </Body>
  </Html>
)

const main = {
  backgroundColor: "#ffffff",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif',
}

const container = {
  margin: "0 auto",
  padding: "20px 0 48px",
  maxWidth: "560px",
}

const h1 = {
  color: "#333",
  fontSize: "24px",
  fontWeight: "600",
  lineHeight: "40px",
  margin: "0 0 20px",
}

const text = {
  color: "#333",
  fontSize: "16px",
  lineHeight: "26px",
  margin: "0 0 16px",
}

const button = {
  backgroundColor: "#007ee6",
  borderRadius: "8px",
  color: "#fff",
  fontSize: "16px",
  textDecoration: "none",
  textAlign: "center" as const,
  display: "inline-block",
  padding: "12px 24px",
  margin: "20px 0",
}

const footer = {
  color: "#8898aa",
  fontSize: "12px",
  lineHeight: "16px",
  margin: "20px 0 0",
}
