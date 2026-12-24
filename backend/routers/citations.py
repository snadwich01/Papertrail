from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from database import engine
from services.auth import get_current_user
from urllib.parse import quote
import requests

router = APIRouter(prefix='/citations', tags=['Citation Generator'])


@router.get('/{paper_id}')
def citation_metadata(paper_id: int, user_id: int = Depends(get_current_user)):
    # Only generate citations for papers in the user's own bookmarks.
    with engine.connect() as connection:
        paper = connection.execute(text('''
            SELECT p.* FROM academic_paper p JOIN bookmarks b
            ON p.paper_id = b.paper_id
            WHERE b.user_id = :uid AND p.paper_id = :pid
        '''), {'uid': user_id, 'pid': paper_id}).mappings().first()
        if not paper:
            raise HTTPException(404, 'Bookmarked paper not found.')
        names = connection.execute(text('''
            SELECT a.author_name FROM author a JOIN paper_author pa
            ON a.author_id = pa.author_id WHERE pa.paper_id = :pid
            ORDER BY pa.author_pos, a.author_id
        '''), {'pid': paper_id}).scalars().all()
    result = dict(paper)
    result['authors'] = [{'literal': name} for name in names]
    result['source'] = 'Stored metadata'
    # Retrieve richer bibliographic fields when a DOI is available.
    if paper['doi']:
        try:
            response = requests.get('https://api.crossref.org/works/' + quote(paper['doi'], safe=''), timeout=8)
            response.raise_for_status()
            item = response.json()['message']
            result.update({key: item.get(key) for key in ('volume', 'issue', 'page', 'publisher', 'article-number')})
            result['container'] = (item.get('container-title') or [''])[0]
            result['authors'] = item.get('author') or result['authors']
            result['publication_type'] = item.get('type') or result['publication_type']
            date = item.get('published') or item.get('issued') or {}
            parts = date.get('date-parts') or [[]]
            if parts[0]:
                result['publication_year'] = parts[0][0]
            result['source'] = 'Crossref and stored metadata'
        except (requests.RequestException, ValueError, KeyError, TypeError):
            pass
    return result
