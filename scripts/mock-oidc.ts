import { Events, OAuth2Server } from "oauth2-mock-server";

const server = new OAuth2Server();
await server.issuer.keys.generate("RS256");

server.service.on(Events.BeforeTokenSigning, (token) => {
  token.payload.email = "pocket@example.com";
  token.payload.email_verified = true;
  token.payload.name = "Pocket User";
});

server.service.on(Events.BeforeUserinfo, (userInfoResponse) => {
  userInfoResponse.body = {
    sub: "johndoe",
    email: "pocket@example.com",
    email_verified: true,
    name: "Pocket User",
  };
});

await server.start(3200, "localhost");
console.log("Mock PocketID provider listening on http://localhost:3200");

async function stop() {
  await server.stop();
  process.exit(0);
}

process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
