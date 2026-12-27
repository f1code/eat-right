import { Route, Routes } from 'react-router';
import { TabBar } from './ui/TabBar';

const Screen = ({ title }: { title: string }) => (
  <div className="screen">
    <header className="head"><h1>{title}</h1></header>
    <div className="fill" />
    <TabBar />
  </div>
);

export const App = () => (
  <Routes>
    <Route path="/" element={<Screen title="This week" />} />
    <Route path="/week" element={<Screen title="Your week" />} />
    <Route path="/cook" element={<Screen title="What can I cook?" />} />
  </Routes>
);
