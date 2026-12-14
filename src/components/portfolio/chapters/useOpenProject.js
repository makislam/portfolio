import { useNavigate } from 'react-router-dom';

// Projects with a route open their own page; the rest open the modal.
export function useOpenProject(onSelect) {
  const navigate = useNavigate();
  return (project) => (project.route ? navigate(project.route) : onSelect(project));
}
