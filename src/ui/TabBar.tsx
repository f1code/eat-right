import { NavLink } from 'react-router';
import { Icon } from './Icon';

export const TabBar = () => (
  <nav aria-label="Main" className="tabbar">
    <NavLink to="/" end><Icon name="today" />Today</NavLink>
    <NavLink to="/week"><Icon name="week" />Week</NavLink>
    <NavLink to="/cook"><Icon name="cook" />Cook</NavLink>
  </nav>
);
