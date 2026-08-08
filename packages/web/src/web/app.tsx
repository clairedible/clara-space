import { Route, Switch } from "wouter";
import Index from "./pages/index";
import WeekPage from "./pages/week";
import EventsPage from "./pages/events";
import MonthPage from "./pages/month";
import { Provider } from "./components/provider";
import { Shell } from "./components/shell";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  return (
    <Provider>
      <Shell>
        <Switch>
          <Route path="/" component={Index} />
          <Route path="/week" component={WeekPage} />
          <Route path="/events" component={EventsPage} />
          <Route path="/month" component={MonthPage} />
        </Switch>
      </Shell>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
