create database papertrail;

use papertrail;


-- =========================================
-- 1. user
-- =========================================

create table user (
    user_id int not null,
    full_name varchar(100) not null,
    email varchar(100) not null unique,
    password_hash varchar(255) not null,
    profile_picture mediumtext null,
    created_at timestamp default current_timestamp,
    primary key (user_id)
);


-- =========================================
-- 2. academic paper
-- =========================================

create table academic_paper (
    paper_id int not null,
    title varchar(255) not null,
    publication_year int,
    doi varchar(100) unique,
    publication_type varchar(50),
    original_link text,
    primary key (paper_id)
);


-- =========================================
-- 3. author
-- =========================================

create table author (
    author_id int not null,
    author_name varchar(100) not null,
    primary key (author_id)
);


-- =========================================
-- 4. research topic
-- =========================================

create table research_topic (
    topic_id int not null,
    topic_name varchar(100) not null,
    owner_user_id int not null,
    primary key (topic_id),
    constraint uq_research_topic_owner_name unique (owner_user_id, topic_name),
    constraint fk_research_topic_owner foreign key (owner_user_id)
        references user(user_id) on delete cascade
);


-- =========================================
-- 5. project
-- =========================================

create table project (
    project_id int not null,
    owner_user_id int not null,
    project_name varchar(150) not null,
    description text,
    created_at timestamp default current_timestamp,
    primary key (project_id),
    foreign key (owner_user_id)
        references user(user_id)
        on delete cascade
);


-- =========================================
-- 6. personal notes
-- =========================================

create table notes (
    note_id int not null,
    user_id int not null,
    paper_id int not null,
    note_content text not null,
    created_at timestamp default current_timestamp,
    updated_at timestamp default current_timestamp
        on update current_timestamp,
    primary key (note_id),
    foreign key (user_id)
        references user(user_id)
        on delete cascade,
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade
);


-- =========================================
-- 7. paper task allocation
-- =========================================

create table paper_task_allocation (
    assignment_id int not null,
    project_id int not null,
    paper_id int not null,
    assigned_to int not null,
    assigned_by int not null,
    status varchar(20) default 'not started',
    assigned_at timestamp default current_timestamp,
    primary key (assignment_id),
    foreign key (project_id)
        references project(project_id)
        on delete cascade,
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade,
    foreign key (assigned_to)
        references user(user_id)
        on delete cascade,
    foreign key (assigned_by)
        references user(user_id)
        on delete cascade,
    check (status in ('not started', 'in progress', 'completed'))
);


-- =========================================
-- 8. paper author
-- =========================================

create table paper_author (
    paper_id int not null,
    author_id int not null,
    author_pos int,
    primary key (paper_id, author_id),
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade,
    foreign key (author_id)
        references author(author_id)
        on delete cascade
);


-- =========================================
-- 9. paper topic
-- =========================================

create table paper_topic (
    paper_id int not null,
    topic_id int not null,
    primary key (paper_id, topic_id),
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade,
    foreign key (topic_id)
        references research_topic(topic_id)
        on delete cascade
);


-- =========================================
-- 10. bookmarks
-- =========================================

create table bookmarks (
    user_id int not null,
    paper_id int not null,
    saved_at timestamp default current_timestamp,
    primary key (user_id, paper_id),
    foreign key (user_id)
        references user(user_id)
        on delete cascade,
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade
);


-- =========================================
-- 11. project membership
-- =========================================

create table project_membership (
    project_id int not null,
    user_id int not null,
    joined_at timestamp default current_timestamp,
    role varchar(50) default 'member',
    primary key (project_id, user_id),
    foreign key (project_id)
        references project(project_id)
        on delete cascade,
    foreign key (user_id)
        references user(user_id)
        on delete cascade
);


-- =========================================
-- 12. project paper
-- =========================================

create table project_paper (
    project_id int not null,
    paper_id int not null,
    added_at timestamp default current_timestamp,
    primary key (project_id, paper_id),
    foreign key (project_id)
        references project(project_id)
        on delete cascade,
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade
);


-- =========================================
-- 13. paper comment
-- general comments shared by registered users
-- =========================================

create table paper_comment (
    comment_id int not null,
    user_id int not null,
    paper_id int not null,
    comment_content text not null,
    created_at timestamp default current_timestamp,
    primary key (comment_id),
    foreign key (user_id)
        references user(user_id)
        on delete cascade,
    foreign key (paper_id)
        references academic_paper(paper_id)
        on delete cascade
);


-- =========================================
-- 14. project comment
-- comments visible only to project members
-- =========================================

create table project_comment (
    comment_id int not null,
    user_id int not null,
    project_id int not null,
    paper_id int not null,
    comment_content text not null,
    created_at timestamp default current_timestamp,
    primary key (comment_id),
    foreign key (user_id)
        references user(user_id)
        on delete cascade,
    foreign key (project_id, paper_id)
        references project_paper(project_id, paper_id)
        on delete cascade
);
