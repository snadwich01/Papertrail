from fastapi import APIRouter, Depends
from sqlalchemy import text
from database import engine
from services.auth import get_current_user
from routers.projects import get_project, check_project_access

router = APIRouter(prefix='/progress', tags=['Research Progress Dashboard'])


@router.get('/{project_id}')
def project_progress(project_id: int, user_id: int = Depends(get_current_user)):
    # Project members may view aggregate team progress, but not change assignments here.
    with engine.connect() as connection:
        project = get_project(connection, project_id)
        check_project_access(connection, project, user_id)
        params = {'pid': project_id}
        papers = connection.execute(text('''
            SELECT COUNT(*) FROM project_paper WHERE project_id = :pid
        '''), params).scalar_one()
        assigned = connection.execute(text('''
            SELECT COUNT(DISTINCT pp.paper_id) FROM project_paper pp
            JOIN paper_task_allocation a ON a.project_id = pp.project_id AND a.paper_id = pp.paper_id
            WHERE pp.project_id = :pid
        '''), params).scalar_one()
        rows = connection.execute(text('''
            SELECT u.user_id, u.full_name, pm.role,
                COUNT(a.assignment_id) AS total,
                SUM(CASE WHEN a.status = 'completed' THEN 1 ELSE 0 END) AS completed,
                SUM(CASE WHEN a.status = 'in progress' THEN 1 ELSE 0 END) AS in_progress,
                SUM(CASE WHEN a.status = 'not started' THEN 1 ELSE 0 END) AS not_started
            FROM project_membership pm JOIN `user` u ON u.user_id = pm.user_id
            LEFT JOIN paper_task_allocation a ON a.project_id = pm.project_id AND a.assigned_to = pm.user_id
            WHERE pm.project_id = :pid
            GROUP BY u.user_id, u.full_name, pm.role ORDER BY u.full_name, u.user_id
        '''), params).mappings().all()
    members = []
    for row in rows:
        member = dict(row)
        for key in ('total', 'completed', 'in_progress', 'not_started'):
            member[key] = int(member[key] or 0)
        member['pending'] = member['total'] - member['completed']
        member['percent'] = round(100 * member['completed'] / member['total'], 1) if member['total'] else 0
        members.append(member)
    totals = {key: sum(m[key] for m in members) for key in ('total', 'completed', 'pending', 'in_progress', 'not_started')}
    return {'total_papers': papers, 'unassigned_papers': papers - assigned, **totals,
            'percent': round(100 * totals['completed'] / totals['total'], 1) if totals['total'] else 0,
            'members': members}
