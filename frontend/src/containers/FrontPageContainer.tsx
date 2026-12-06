import { Container } from "@mui/material"

// The content for front page comes here
export default function FrontPageContainer() {
  return (
    <Container sx={{ textAlign: "center", paddingTop: 10}}>
      <h1>Welcome to the Home page</h1>
      <h2>To navigate this application, use the navigation menu</h2>
    </Container>
  )
}
