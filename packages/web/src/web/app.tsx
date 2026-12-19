import { Redirect, Route, Switch } from "wouter";
import Index from "./pages/index";
import CollegePage from "./pages/college";
import WeekPage from "./pages/week";
import MonthPage from "./pages/month";
import LinksPage from "./pages/links";
import HtmlPreviewPage from "./pages/html-preview";
import { Provider } from "./components/provider";
import { Shell } from "./components/shell";
import { PinLock } from "./components/pin-lock";
import { HiddenTabRedirect } from "./components/hidden-tab-redirect";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  return (
    <Provider>
      <PinLock>
        <Switch>
          <Route path="/html-preview/:id" component={HtmlPreviewPage} />
          <Route>
        <Shell>
          <HiddenTabRedirect>
          <Switch>
            {/* College is the landing tab. */}
            <Route path="/">
              <Redirect to="/college" />
            </Route>
            <Route path="/college" component={CollegePage} />
            <Route path="/college/:sub" component={CollegePage} />
            <Route path="/board" component={Index} />
            <Route path="/week" component={WeekPage} />
            <Route path="/month" component={MonthPage} />
            <Route path="/links" component={LinksPage} />
            <Route path="/links/:sub" component={LinksPage} />
            {/* Events tab was merged into Monthly — keep old links working. */}
            <Route path="/events">
              <Redirect to="/month" />
            </Route>
            <Route>
              <Redirect to="/college" />
            </Route>
          </Switch>
          </HiddenTabRedirect>
        </Shell>
          </Route>
        </Switch>
      </PinLock>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
