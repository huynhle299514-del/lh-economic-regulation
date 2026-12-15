
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "access_events": {
                  Row: {
                    "action": string,"at": string,"detail": string | null,"id": number,"organization_id": string,"path": string | null,"project_id": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"at"?: string,"detail"?: string | null,"id"?: never,"organization_id": string,"path"?: string | null,"project_id"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"at"?: string,"detail"?: string | null,"id"?: never,"organization_id"?: string,"path"?: string | null,"project_id"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "access_events_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_runs": {
                  Row: {
                    "analyses": (string)[],"error": string | null,"external": boolean,"finished_at": string | null,"id": string,"model": string | null,"organization_id": string,"project_id": string | null,"prompt_version": string,"provider": string,"sent_summary": Json | null,"started_at": string,"started_by": string | null,"stats": NonNullable<Json>,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "analyses": (string)[],"error"?: string | null,"external"?: boolean,"finished_at"?: string | null,"id"?: string,"model"?: string | null,"organization_id": string,"project_id"?: string | null,"prompt_version": string,"provider": string,"sent_summary"?: Json | null,"started_at"?: string,"started_by"?: string | null,"stats"?: NonNullable<Json>,"status"?: string
                  }
                  Update: {
                    "analyses"?: (string)[],"error"?: string | null,"external"?: boolean,"finished_at"?: string | null,"id"?: string,"model"?: string | null,"organization_id"?: string,"project_id"?: string | null,"prompt_version"?: string,"provider"?: string,"sent_summary"?: Json | null,"started_at"?: string,"started_by"?: string | null,"stats"?: NonNullable<Json>,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_runs_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_runs_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"ai_settings": {
                  Row: {
                    "authorization_note": string | null,"authorized_at": string | null,"authorized_by": string | null,"external_allowed": boolean,"model": string | null,"organization_id": string,"provider": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "authorization_note"?: string | null,"authorized_at"?: string | null,"authorized_by"?: string | null,"external_allowed"?: boolean,"model"?: string | null,"organization_id": string,"provider"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "authorization_note"?: string | null,"authorized_at"?: string | null,"authorized_by"?: string | null,"external_allowed"?: boolean,"model"?: string | null,"organization_id"?: string,"provider"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_settings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_suggestion_sources": {
                  Row: {
                    "organization_id": string,"source_id": string,"source_type": string,"suggestion_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "organization_id": string,"source_id": string,"source_type": string,"suggestion_id": string
                  }
                  Update: {
                    "organization_id"?: string,"source_id"?: string,"source_type"?: string,"suggestion_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_suggestion_sources_organization_id_suggestion_id_fkey"
      columns: ["organization_id","suggestion_id"]
isOneToOne: false
      referencedRelation: "ai_suggestions"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"ai_suggestions": {
                  Row: {
                    "analysis": string,"body": string | null,"claims": NonNullable<Json>,"code": string,"confidence": number | null,"created_at": string,"fingerprint": string,"id": string,"label": string,"model": string | null,"organization_id": string,"project_id": string | null,"proposal": NonNullable<Json>,"provider": string,"result_id": string | null,"result_type": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"run_id": string,"severity": number | null,"status": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis": string,"body"?: string | null,"claims": NonNullable<Json>,"code"?: string,"confidence"?: number | null,"created_at"?: string,"fingerprint": string,"id"?: string,"label"?: string,"model"?: string | null,"organization_id": string,"project_id"?: string | null,"proposal"?: NonNullable<Json>,"provider": string,"result_id"?: string | null,"result_type"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"run_id": string,"severity"?: number | null,"status"?: string,"title": string
                  }
                  Update: {
                    "analysis"?: string,"body"?: string | null,"claims"?: NonNullable<Json>,"code"?: string,"confidence"?: number | null,"created_at"?: string,"fingerprint"?: string,"id"?: string,"label"?: string,"model"?: string | null,"organization_id"?: string,"project_id"?: string | null,"proposal"?: NonNullable<Json>,"provider"?: string,"result_id"?: string | null,"result_type"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"run_id"?: string,"severity"?: number | null,"status"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_suggestions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_suggestions_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "ai_suggestions_organization_id_run_id_fkey"
      columns: ["organization_id","run_id"]
isOneToOne: false
      referencedRelation: "ai_runs"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_kind": string,"actor_user_id": string | null,"changes": Json | null,"id": number,"occurred_at": string,"organization_id": string,"record_id": string | null,"record_label": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_kind"?: string,"actor_user_id"?: string | null,"changes"?: Json | null,"id"?: never,"occurred_at"?: string,"organization_id": string,"record_id"?: string | null,"record_label"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_kind"?: string,"actor_user_id"?: string | null,"changes"?: Json | null,"id"?: never,"occurred_at"?: string,"organization_id"?: string,"record_id"?: string | null,"record_label"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_steps": {
                  Row: {
                    "completed_at": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"project_id": string,"status": string,"step_no": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"project_id": string,"status"?: string,"step_no": number,"updated_at"?: string
                  }
                  Update: {
                    "completed_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"project_id"?: string,"status"?: string,"step_no"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_steps_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_steps_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"bottlenecks": {
                  Row: {
                    "archived_at": string | null,"area": string,"avg_delay_days": number | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"finding_id": string | null,"id": string,"impact_amount": number | null,"impact_basis": string | null,"measured_at": string,"measurement_basis": string,"organization_id": string,"owner_employee_id": string | null,"process_id": string | null,"queue_size": number | null,"resource_id": string | null,"severity": number,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"area"?: string,"avg_delay_days"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"finding_id"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"measured_at"?: string,"measurement_basis"?: string,"organization_id": string,"owner_employee_id"?: string | null,"process_id"?: string | null,"queue_size"?: number | null,"resource_id"?: string | null,"severity"?: number,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"area"?: string,"avg_delay_days"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"finding_id"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"measured_at"?: string,"measurement_basis"?: string,"organization_id"?: string,"owner_employee_id"?: string | null,"process_id"?: string | null,"queue_size"?: number | null,"resource_id"?: string | null,"severity"?: number,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bottlenecks_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "v_finding_chain"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_owner_employee_id_fkey"
      columns: ["organization_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_process_id_fkey"
      columns: ["organization_id","process_id"]
isOneToOne: false
      referencedRelation: "processes"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "bottlenecks_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "archived_at": string | null,"client_org_id": string | null,"code": string,"contact_name": string | null,"created_at": string,"created_by": string | null,"email": string | null,"id": string,"industry": string | null,"name": string,"notes": string | null,"organization_id": string,"phone": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"client_org_id"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"industry"?: string | null,"name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"client_org_id"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"id"?: string,"industry"?: string | null,"name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_client_org_id_fkey"
      columns: ["client_org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clients_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"archived_at": string | null,"code": string,"contact_name": string | null,"created_at": string,"created_by": string | null,"credit_limit": number | null,"credit_terms_days": number,"data_origin": string,"email": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"phone": string | null,"resource_id": string | null,"segment": string,"tax_code": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"archived_at"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_limit"?: number | null,"credit_terms_days"?: number,"data_origin"?: string,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"resource_id"?: string | null,"segment"?: string,"tax_code"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"archived_at"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"credit_limit"?: number | null,"credit_terms_days"?: number,"data_origin"?: string,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"resource_id"?: string | null,"segment"?: string,"tax_code"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "customers_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"decision_evidence": {
                  Row: {
                    "created_at": string,"decision_id": string,"evidence_id": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decision_id": string,"evidence_id": string,"organization_id": string
                  }
                  Update: {
                    "created_at"?: string,"decision_id"?: string,"evidence_id"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "decision_evidence_organization_id_decision_id_fkey"
      columns: ["organization_id","decision_id"]
isOneToOne: false
      referencedRelation: "decisions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "decision_evidence_organization_id_evidence_id_fkey"
      columns: ["organization_id","evidence_id"]
isOneToOne: false
      referencedRelation: "evidence"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "decision_evidence_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"decision_recommendations": {
                  Row: {
                    "created_at": string,"decision_id": string,"organization_id": string,"recommendation_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decision_id": string,"organization_id": string,"recommendation_id": string
                  }
                  Update: {
                    "created_at"?: string,"decision_id"?: string,"organization_id"?: string,"recommendation_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "decision_recommendations_organization_id_decision_id_fkey"
      columns: ["organization_id","decision_id"]
isOneToOne: false
      referencedRelation: "decisions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "decision_recommendations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decision_recommendations_organization_id_recommendation_id_fkey"
      columns: ["organization_id","recommendation_id"]
isOneToOne: false
      referencedRelation: "recommendations"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"decisions": {
                  Row: {
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"decided_by": string | null,"decision_date": string | null,"decision_owner_employee_id": string | null,"description": string,"expected_impact": string | null,"id": string,"organization_id": string,"project_id": string | null,"review_date": string | null,"risk": string | null,"status": string,"status_changed_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decided_by"?: string | null,"decision_date"?: string | null,"decision_owner_employee_id"?: string | null,"description": string,"expected_impact"?: string | null,"id"?: string,"organization_id": string,"project_id"?: string | null,"review_date"?: string | null,"risk"?: string | null,"status"?: string,"status_changed_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decided_by"?: string | null,"decision_date"?: string | null,"decision_owner_employee_id"?: string | null,"description"?: string,"expected_impact"?: string | null,"id"?: string,"organization_id"?: string,"project_id"?: string | null,"review_date"?: string | null,"risk"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "decisions_organization_id_decision_owner_employee_id_fkey"
      columns: ["organization_id","decision_owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "decisions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "archived_at": string | null,"code": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"description": string | null,"head_employee_id": string | null,"id": string,"name": string,"organization_id": string,"parent_department_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description"?: string | null,"head_employee_id"?: string | null,"id"?: string,"name": string,"organization_id": string,"parent_department_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description"?: string | null,"head_employee_id"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"parent_department_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "departments_organization_id_head_employee_id_fkey"
      columns: ["organization_id","head_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "departments_organization_id_parent_department_id_fkey"
      columns: ["organization_id","parent_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "archived_at": string | null,"category": string | null,"category_source": string | null,"code": string,"content_hash": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"doc_type": string,"document_date": string | null,"external_url": string | null,"file_name": string | null,"id": string,"last_reviewed_at": string | null,"mime_type": string | null,"organization_id": string,"owner_employee_id": string | null,"project_id": string | null,"resource_id": string | null,"size_bytes": number | null,"source_system": string | null,"storage_path": string | null,"title": string,"updated_at": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category"?: string | null,"category_source"?: string | null,"code"?: string,"content_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"doc_type"?: string,"document_date"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"last_reviewed_at"?: string | null,"mime_type"?: string | null,"organization_id": string,"owner_employee_id"?: string | null,"project_id"?: string | null,"resource_id"?: string | null,"size_bytes"?: number | null,"source_system"?: string | null,"storage_path"?: string | null,"title": string,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: string | null,"category_source"?: string | null,"code"?: string,"content_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"doc_type"?: string,"document_date"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"last_reviewed_at"?: string | null,"mime_type"?: string | null,"organization_id"?: string,"owner_employee_id"?: string | null,"project_id"?: string | null,"resource_id"?: string | null,"size_bytes"?: number | null,"source_system"?: string | null,"storage_path"?: string | null,"title"?: string,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_organization_id_owner_employee_id_fkey"
      columns: ["organization_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "documents_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"employees": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"email": string | null,"employment_status": string,"full_name": string,"id": string,"organization_id": string,"phone": string | null,"resource_id": string | null,"title": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"email"?: string | null,"employment_status"?: string,"full_name": string,"id"?: string,"organization_id": string,"phone"?: string | null,"resource_id"?: string | null,"title"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"email"?: string | null,"employment_status"?: string,"full_name"?: string,"id"?: string,"organization_id"?: string,"phone"?: string | null,"resource_id"?: string | null,"title"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "employees_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "employees_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employees_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "employees_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"evidence": {
                  Row: {
                    "archived_at": string | null,"basis": string,"code": string,"collected_at": string,"collected_by_employee_id": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"data_ref": Json | null,"description": string | null,"document_id": string | null,"id": string,"knowledge_record_id": string | null,"meeting_id": string | null,"organization_id": string,"project_id": string | null,"source_description": string,"source_type": string,"title": string,"updated_at": string,"verification_note": string | null,"verification_status": string,"verified_at": string | null,"verified_by": string | null,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"basis"?: string,"code"?: string,"collected_at"?: string,"collected_by_employee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"data_ref"?: Json | null,"description"?: string | null,"document_id"?: string | null,"id"?: string,"knowledge_record_id"?: string | null,"meeting_id"?: string | null,"organization_id": string,"project_id"?: string | null,"source_description": string,"source_type": string,"title": string,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null,"visibility"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"basis"?: string,"code"?: string,"collected_at"?: string,"collected_by_employee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"data_ref"?: Json | null,"description"?: string | null,"document_id"?: string | null,"id"?: string,"knowledge_record_id"?: string | null,"meeting_id"?: string | null,"organization_id"?: string,"project_id"?: string | null,"source_description"?: string,"source_type"?: string,"title"?: string,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_meeting_fk"
      columns: ["organization_id","meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "evidence_organization_id_collected_by_employee_id_fkey"
      columns: ["organization_id","collected_by_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "evidence_organization_id_document_id_fkey"
      columns: ["organization_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "evidence_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidence_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"evidence_resources": {
                  Row: {
                    "created_at": string,"evidence_id": string,"organization_id": string,"resource_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"evidence_id": string,"organization_id": string,"resource_id": string
                  }
                  Update: {
                    "created_at"?: string,"evidence_id"?: string,"organization_id"?: string,"resource_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_resources_organization_id_evidence_id_fkey"
      columns: ["organization_id","evidence_id"]
isOneToOne: false
      referencedRelation: "evidence"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "evidence_resources_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidence_resources_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "evidence_resources_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"financial_records": {
                  Row: {
                    "amount": number,"basis": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"evidence_id": string | null,"id": string,"metric": string,"notes": string | null,"organization_id": string,"period_end": string,"period_start": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"evidence_id"?: string | null,"id"?: string,"metric": string,"notes"?: string | null,"organization_id": string,"period_end": string,"period_start": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"evidence_id"?: string | null,"id"?: string,"metric"?: string,"notes"?: string | null,"organization_id"?: string,"period_end"?: string,"period_start"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_records_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "financial_records_organization_id_evidence_id_fkey"
      columns: ["organization_id","evidence_id"]
isOneToOne: false
      referencedRelation: "evidence"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "financial_records_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"finding_evidence": {
                  Row: {
                    "created_at": string,"evidence_id": string,"finding_id": string,"organization_id": string,"relevance_note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"evidence_id": string,"finding_id": string,"organization_id": string,"relevance_note"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"evidence_id"?: string,"finding_id"?: string,"organization_id"?: string,"relevance_note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "finding_evidence_organization_id_evidence_id_fkey"
      columns: ["organization_id","evidence_id"]
isOneToOne: false
      referencedRelation: "evidence"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_evidence_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_evidence_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "v_finding_chain"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_evidence_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"finding_resources": {
                  Row: {
                    "created_at": string,"finding_id": string,"organization_id": string,"resource_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"finding_id": string,"organization_id": string,"resource_id": string
                  }
                  Update: {
                    "created_at"?: string,"finding_id"?: string,"organization_id"?: string,"resource_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "finding_resources_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_resources_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "v_finding_chain"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_resources_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finding_resources_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "finding_resources_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"findings": {
                  Row: {
                    "archived_at": string | null,"assertion_type": string,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"estimated_impact": string | null,"id": string,"impact_amount": number | null,"impact_basis": string | null,"kind": string,"location": string | null,"organization_id": string,"principle": number | null,"project_id": string | null,"responsible_employee_id": string | null,"severity": number,"status": string,"status_changed_at": string,"status_note": string | null,"title": string,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"assertion_type"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"estimated_impact"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"kind"?: string,"location"?: string | null,"organization_id": string,"principle"?: number | null,"project_id"?: string | null,"responsible_employee_id"?: string | null,"severity"?: number,"status"?: string,"status_changed_at"?: string,"status_note"?: string | null,"title": string,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"assertion_type"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"estimated_impact"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"kind"?: string,"location"?: string | null,"organization_id"?: string,"principle"?: number | null,"project_id"?: string | null,"responsible_employee_id"?: string | null,"severity"?: number,"status"?: string,"status_changed_at"?: string,"status_note"?: string | null,"title"?: string,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "findings_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "findings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "findings_organization_id_responsible_employee_id_fkey"
      columns: ["organization_id","responsible_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "findings_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"inventory_movements": {
                  Row: {
                    "basis": string,"created_at": string,"created_by": string | null,"data_origin": string,"id": string,"movement_date": string,"notes": string | null,"organization_id": string,"product_id": string,"quantity": number,"reason": string,"transaction_id": string | null,"transaction_line_id": string | null,"unit_cost": number,"updated_at": string,"value": number | null,"warehouse_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"id"?: string,"movement_date": string,"notes"?: string | null,"organization_id": string,"product_id": string,"quantity": number,"reason": string,"transaction_id"?: string | null,"transaction_line_id"?: string | null,"unit_cost"?: number,"updated_at"?: string,"value"?: never,"warehouse_id": string
                  }
                  Update: {
                    "basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"id"?: string,"movement_date"?: string,"notes"?: string | null,"organization_id"?: string,"product_id"?: string,"quantity"?: number,"reason"?: string,"transaction_id"?: string | null,"transaction_line_id"?: string | null,"unit_cost"?: number,"updated_at"?: string,"value"?: never,"warehouse_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_product_id_fkey"
      columns: ["organization_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_transaction_id_fkey"
      columns: ["organization_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_transaction_line_id_fkey"
      columns: ["organization_id","transaction_line_id"]
isOneToOne: false
      referencedRelation: "transaction_lines"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_warehouse_id_fkey"
      columns: ["organization_id","warehouse_id"]
isOneToOne: false
      referencedRelation: "warehouses"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"kpi_values": {
                  Row: {
                    "basis": string,"created_at": string,"created_by": string | null,"data_origin": string,"evidence_id": string | null,"id": string,"kpi_id": string,"notes": string | null,"organization_id": string,"period_end": string,"period_start": string,"updated_at": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"evidence_id"?: string | null,"id"?: string,"kpi_id": string,"notes"?: string | null,"organization_id": string,"period_end": string,"period_start": string,"updated_at"?: string,"value": number
                  }
                  Update: {
                    "basis"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"evidence_id"?: string | null,"id"?: string,"kpi_id"?: string,"notes"?: string | null,"organization_id"?: string,"period_end"?: string,"period_start"?: string,"updated_at"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "kpi_values_organization_id_evidence_id_fkey"
      columns: ["organization_id","evidence_id"]
isOneToOne: false
      referencedRelation: "evidence"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "kpi_values_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "kpi_values_organization_id_kpi_id_fkey"
      columns: ["organization_id","kpi_id"]
isOneToOne: false
      referencedRelation: "kpis"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"kpis": {
                  Row: {
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"direction": string,"frequency": string,"id": string,"name": string,"organization_id": string,"owner_employee_id": string | null,"process_id": string | null,"target": number | null,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"direction"?: string,"frequency"?: string,"id"?: string,"name": string,"organization_id": string,"owner_employee_id"?: string | null,"process_id"?: string | null,"target"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"direction"?: string,"frequency"?: string,"id"?: string,"name"?: string,"organization_id"?: string,"owner_employee_id"?: string | null,"process_id"?: string | null,"target"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "kpis_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "kpis_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "kpis_organization_id_owner_employee_id_fkey"
      columns: ["organization_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "kpis_organization_id_process_id_fkey"
      columns: ["organization_id","process_id"]
isOneToOne: false
      referencedRelation: "processes"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "archived_at": string | null,"client_id": string | null,"code": string,"company_name": string,"contact_name": string | null,"created_at": string,"created_by": string | null,"email": string | null,"estimated_value": number | null,"id": string,"industry": string | null,"lost_reason": string | null,"next_action": string | null,"next_action_date": string | null,"notes": string | null,"organization_id": string,"owner_user_id": string | null,"phone": string | null,"service_package_id": string | null,"source": string,"stage": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"client_id"?: string | null,"code"?: string,"company_name": string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"estimated_value"?: number | null,"id"?: string,"industry"?: string | null,"lost_reason"?: string | null,"next_action"?: string | null,"next_action_date"?: string | null,"notes"?: string | null,"organization_id": string,"owner_user_id"?: string | null,"phone"?: string | null,"service_package_id"?: string | null,"source"?: string,"stage"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"client_id"?: string | null,"code"?: string,"company_name"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"estimated_value"?: number | null,"id"?: string,"industry"?: string | null,"lost_reason"?: string | null,"next_action"?: string | null,"next_action_date"?: string | null,"notes"?: string | null,"organization_id"?: string,"owner_user_id"?: string | null,"phone"?: string | null,"service_package_id"?: string | null,"source"?: string,"stage"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_organization_id_client_id_fkey"
      columns: ["organization_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "leads_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_organization_id_service_package_id_fkey"
      columns: ["organization_id","service_package_id"]
isOneToOne: false
      referencedRelation: "service_packages"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "audit_step_no": number | null,"code": string,"created_at": string,"created_by": string | null,"held_on": string,"id": string,"kind": string,"notes": string | null,"organization_id": string,"participants": string | null,"project_id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audit_step_no"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"held_on"?: string,"id"?: string,"kind"?: string,"notes"?: string | null,"organization_id": string,"participants"?: string | null,"project_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "audit_step_no"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"held_on"?: string,"id"?: string,"kind"?: string,"notes"?: string | null,"organization_id"?: string,"participants"?: string | null,"project_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "can_edit_diagnostics": boolean,"created_at": string,"expires_at": string | null,"granted_by": string | null,"id": string,"organization_id": string,"project_id": string | null,"revoked_at": string | null,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "can_edit_diagnostics"?: boolean,"created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"id"?: string,"organization_id": string,"project_id"?: string | null,"revoked_at"?: string | null,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "can_edit_diagnostics"?: boolean,"created_at"?: string,"expires_at"?: string | null,"granted_by"?: string | null,"id"?: string,"organization_id"?: string,"project_id"?: string | null,"revoked_at"?: string | null,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"org_counters": {
                  Row: {
                    "next_value": number,"organization_id": string,"prefix": string
                  }
                  ComputedFields: never
                  Insert: {
                    "next_value"?: number,"organization_id": string,"prefix": string
                  }
                  Update: {
                    "next_value"?: number,"organization_id"?: string,"prefix"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_counters_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organization_invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"id": string,"invited_by": string | null,"organization_id": string,"revoked_at": string | null,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"id"?: string,"invited_by"?: string | null,"organization_id": string,"revoked_at"?: string | null,"role": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"invited_by"?: string | null,"organization_id"?: string,"revoked_at"?: string | null,"role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "address": string | null,"archived_at": string | null,"created_at": string,"created_by": string | null,"default_currency": string,"description": string | null,"employee_count_range": string | null,"id": string,"industry": string | null,"is_demo": boolean,"kind": string,"locale": string,"name": string,"slug": string,"tax_code": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_currency"?: string,"description"?: string | null,"employee_count_range"?: string | null,"id"?: string,"industry"?: string | null,"is_demo"?: boolean,"kind"?: string,"locale"?: string,"name": string,"slug": string,"tax_code"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_currency"?: string,"description"?: string | null,"employee_count_range"?: string | null,"id"?: string,"industry"?: string | null,"is_demo"?: boolean,"kind"?: string,"locale"?: string,"name"?: string,"slug"?: string,"tax_code"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"outcomes": {
                  Row: {
                    "actual_outcome": string | null,"actual_value": number | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"decision_id": string,"expected_outcome": string,"expected_value": number | null,"id": string,"lessons_learned": string | null,"measured_at": string | null,"metric_name": string | null,"organization_id": string,"project_id": string | null,"unit": string | null,"updated_at": string,"variance": number | null,"verification_status": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_outcome"?: string | null,"actual_value"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decision_id": string,"expected_outcome": string,"expected_value"?: number | null,"id"?: string,"lessons_learned"?: string | null,"measured_at"?: string | null,"metric_name"?: string | null,"organization_id": string,"project_id"?: string | null,"unit"?: string | null,"updated_at"?: string,"variance"?: never,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "actual_outcome"?: string | null,"actual_value"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decision_id"?: string,"expected_outcome"?: string,"expected_value"?: number | null,"id"?: string,"lessons_learned"?: string | null,"measured_at"?: string | null,"metric_name"?: string | null,"organization_id"?: string,"project_id"?: string | null,"unit"?: string | null,"updated_at"?: string,"variance"?: never,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "outcomes_organization_id_decision_id_fkey"
      columns: ["organization_id","decision_id"]
isOneToOne: false
      referencedRelation: "decisions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "outcomes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outcomes_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"process_steps": {
                  Row: {
                    "created_at": string,"department_id": string | null,"expected_output": string | null,"id": string,"name": string,"organization_id": string,"process_id": string,"seq": number,"sla_days": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"expected_output"?: string | null,"id"?: string,"name": string,"organization_id": string,"process_id": string,"seq": number,"sla_days"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"expected_output"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"process_id"?: string,"seq"?: number,"sla_days"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "process_steps_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "process_steps_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "process_steps_organization_id_process_id_fkey"
      columns: ["organization_id","process_id"]
isOneToOne: false
      referencedRelation: "processes"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"processes": {
                  Row: {
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"criticality": number,"data_origin": string,"department_id": string | null,"description": string | null,"id": string,"name": string,"organization_id": string,"owner_employee_id": string | null,"resource_id": string | null,"target_cycle_days": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"criticality"?: number,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"id"?: string,"name": string,"organization_id": string,"owner_employee_id"?: string | null,"resource_id"?: string | null,"target_cycle_days"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"criticality"?: number,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"organization_id"?: string,"owner_employee_id"?: string | null,"resource_id"?: string | null,"target_cycle_days"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "processes_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "processes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "processes_organization_id_owner_employee_id_fkey"
      columns: ["organization_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "processes_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "processes_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"products": {
                  Row: {
                    "archived_at": string | null,"category": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"id": string,"lead_time_days": number | null,"list_price": number | null,"name": string,"notes": string | null,"organization_id": string,"reorder_point": number,"resource_id": string | null,"sku": string | null,"standard_cost": number | null,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"id"?: string,"lead_time_days"?: number | null,"list_price"?: number | null,"name": string,"notes"?: string | null,"organization_id": string,"reorder_point"?: number,"resource_id"?: string | null,"sku"?: string | null,"standard_cost"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"id"?: string,"lead_time_days"?: number | null,"list_price"?: number | null,"name"?: string,"notes"?: string | null,"organization_id"?: string,"reorder_point"?: number,"resource_id"?: string | null,"sku"?: string | null,"standard_cost"?: number | null,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "products_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"preferred_locale": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"preferred_locale"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"preferred_locale"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_deliverables": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"description": string | null,"document_id": string | null,"due_date": string | null,"id": string,"organization_id": string,"project_id": string,"report_id": string | null,"sort": number,"stage": string,"status": string,"submitted_at": string | null,"title": string,"updated_at": string,"waived_reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"description"?: string | null,"document_id"?: string | null,"due_date"?: string | null,"id"?: string,"organization_id": string,"project_id": string,"report_id"?: string | null,"sort"?: number,"stage"?: string,"status"?: string,"submitted_at"?: string | null,"title": string,"updated_at"?: string,"waived_reason"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"description"?: string | null,"document_id"?: string | null,"due_date"?: string | null,"id"?: string,"organization_id"?: string,"project_id"?: string,"report_id"?: string | null,"sort"?: number,"stage"?: string,"status"?: string,"submitted_at"?: string | null,"title"?: string,"updated_at"?: string,"waived_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_deliverables_organization_id_document_id_fkey"
      columns: ["organization_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "project_deliverables_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_deliverables_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "project_deliverables_organization_id_report_id_fkey"
      columns: ["organization_id","report_id"]
isOneToOne: false
      referencedRelation: "reports"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"project_members": {
                  Row: {
                    "added_at": string,"added_by": string | null,"id": string,"organization_id": string,"project_id": string,"project_role": string,"removed_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"id"?: string,"organization_id": string,"project_id": string,"project_role"?: string,"removed_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"id"?: string,"organization_id"?: string,"project_id"?: string,"project_role"?: string,"removed_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_members_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_members_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "budget": number | null,"client_id": string,"closed_at": string | null,"code": string,"consultancy_org_id": string,"created_at": string,"created_by": string | null,"currency": string,"end_date": string | null,"handover_note": string | null,"id": string,"name": string,"objectives": string | null,"organization_id": string,"scope": string | null,"service_package_id": string,"stage": string,"start_date": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget"?: number | null,"client_id": string,"closed_at"?: string | null,"code"?: string,"consultancy_org_id": string,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"end_date"?: string | null,"handover_note"?: string | null,"id"?: string,"name": string,"objectives"?: string | null,"organization_id": string,"scope"?: string | null,"service_package_id": string,"stage"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "budget"?: number | null,"client_id"?: string,"closed_at"?: string | null,"code"?: string,"consultancy_org_id"?: string,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"end_date"?: string | null,"handover_note"?: string | null,"id"?: string,"name"?: string,"objectives"?: string | null,"organization_id"?: string,"scope"?: string | null,"service_package_id"?: string,"stage"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_consultancy_org_id_client_id_fkey"
      columns: ["consultancy_org_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "projects_consultancy_org_id_fkey"
      columns: ["consultancy_org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_consultancy_org_id_service_package_id_fkey"
      columns: ["consultancy_org_id","service_package_id"]
isOneToOne: false
      referencedRelation: "service_packages"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "projects_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"recommendation_findings": {
                  Row: {
                    "created_at": string,"finding_id": string,"organization_id": string,"recommendation_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"finding_id": string,"organization_id": string,"recommendation_id": string
                  }
                  Update: {
                    "created_at"?: string,"finding_id"?: string,"organization_id"?: string,"recommendation_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recommendation_findings_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendation_findings_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "v_finding_chain"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendation_findings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recommendation_findings_organization_id_recommendation_id_fkey"
      columns: ["organization_id","recommendation_id"]
isOneToOne: false
      referencedRelation: "recommendations"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"recommendations": {
                  Row: {
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"description": string,"due_date": string | null,"effort": string | null,"expected_amount": number | null,"expected_amount_basis": string | null,"expected_benefit": string | null,"from_resource_id": string | null,"id": string,"kind": string,"organization_id": string,"priority": number,"project_id": string | null,"rationale": string | null,"responsible_employee_id": string | null,"status": string,"status_changed_at": string,"title": string,"to_resource_id": string | null,"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description": string,"due_date"?: string | null,"effort"?: string | null,"expected_amount"?: number | null,"expected_amount_basis"?: string | null,"expected_benefit"?: string | null,"from_resource_id"?: string | null,"id"?: string,"kind"?: string,"organization_id": string,"priority"?: number,"project_id"?: string | null,"rationale"?: string | null,"responsible_employee_id"?: string | null,"status"?: string,"status_changed_at"?: string,"title": string,"to_resource_id"?: string | null,"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description"?: string,"due_date"?: string | null,"effort"?: string | null,"expected_amount"?: number | null,"expected_amount_basis"?: string | null,"expected_benefit"?: string | null,"from_resource_id"?: string | null,"id"?: string,"kind"?: string,"organization_id"?: string,"priority"?: number,"project_id"?: string | null,"rationale"?: string | null,"responsible_employee_id"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string,"to_resource_id"?: string | null,"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recommendations_from_res_fk"
      columns: ["organization_id","from_resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendations_from_res_fk"
      columns: ["organization_id","from_resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recommendations_organization_id_responsible_employee_id_fkey"
      columns: ["organization_id","responsible_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendations_project_fk"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendations_to_res_fk"
      columns: ["organization_id","to_resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "recommendations_to_res_fk"
      columns: ["organization_id","to_resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "code": string,"content": NonNullable<Json>,"executive_summary": string | null,"generated_at": string,"generated_by": string | null,"id": string,"organization_id": string,"project_id": string,"published_at": string | null,"published_by": string | null,"report_type": string,"status": string,"title": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string,"content": NonNullable<Json>,"executive_summary"?: string | null,"generated_at"?: string,"generated_by"?: string | null,"id"?: string,"organization_id": string,"project_id": string,"published_at"?: string | null,"published_by"?: string | null,"report_type"?: string,"status"?: string,"title": string,"version": number
                  }
                  Update: {
                    "code"?: string,"content"?: NonNullable<Json>,"executive_summary"?: string | null,"generated_at"?: string,"generated_by"?: string | null,"id"?: string,"organization_id"?: string,"project_id"?: string,"published_at"?: string | null,"published_by"?: string | null,"report_type"?: string,"status"?: string,"title"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"resource_categories": {
                  Row: {
                    "flow_stage": string,"key": string,"label_en": string,"label_vi": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "flow_stage": string,"key": string,"label_en": string,"label_vi": string,"sort_order"?: number
                  }
                  Update: {
                    "flow_stage"?: string,"key"?: string,"label_en"?: string,"label_vi"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"resource_dependencies": {
                  Row: {
                    "created_at": string,"created_by": string | null,"data_origin": string,"dependency_type": string,"description": string | null,"from_resource_id": string,"id": string,"is_single_point": boolean,"organization_id": string,"strength": number,"to_resource_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"dependency_type"?: string,"description"?: string | null,"from_resource_id": string,"id"?: string,"is_single_point"?: boolean,"organization_id": string,"strength"?: number,"to_resource_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"dependency_type"?: string,"description"?: string | null,"from_resource_id"?: string,"id"?: string,"is_single_point"?: boolean,"organization_id"?: string,"strength"?: number,"to_resource_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resource_dependencies_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resource_dependencies_organization_id_from_resource_id_fkey"
      columns: ["organization_id","from_resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "resource_dependencies_organization_id_from_resource_id_fkey"
      columns: ["organization_id","from_resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "resource_dependencies_organization_id_to_resource_id_fkey"
      columns: ["organization_id","to_resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "resource_dependencies_organization_id_to_resource_id_fkey"
      columns: ["organization_id","to_resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "archived_at": string | null,"category": string,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"dependency_level": number,"description": string | null,"id": string,"importance_level": number,"location": string | null,"name": string,"notes": string | null,"organization_id": string,"owner_employee_id": string | null,"replacement_difficulty": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"category": string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"dependency_level"?: number,"description"?: string | null,"id"?: string,"importance_level"?: number,"location"?: string | null,"name": string,"notes"?: string | null,"organization_id": string,"owner_employee_id"?: string | null,"replacement_difficulty"?: number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"category"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"dependency_level"?: number,"description"?: string | null,"id"?: string,"importance_level"?: number,"location"?: string | null,"name"?: string,"notes"?: string | null,"organization_id"?: string,"owner_employee_id"?: string | null,"replacement_difficulty"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_category_fkey"
      columns: ["category"]
isOneToOne: false
      referencedRelation: "resource_categories"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "resources_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "resources_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_organization_id_owner_employee_id_fkey"
      columns: ["organization_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"responsibilities": {
                  Row: {
                    "created_at": string,"department_id": string | null,"employee_id": string | null,"id": string,"organization_id": string,"process_id": string,"process_step_id": string | null,"raci_role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"department_id"?: string | null,"employee_id"?: string | null,"id"?: string,"organization_id": string,"process_id": string,"process_step_id"?: string | null,"raci_role": string
                  }
                  Update: {
                    "created_at"?: string,"department_id"?: string | null,"employee_id"?: string | null,"id"?: string,"organization_id"?: string,"process_id"?: string,"process_step_id"?: string | null,"raci_role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "responsibilities_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "responsibilities_organization_id_employee_id_fkey"
      columns: ["organization_id","employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "responsibilities_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "responsibilities_organization_id_process_id_fkey"
      columns: ["organization_id","process_id"]
isOneToOne: false
      referencedRelation: "processes"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "responsibilities_organization_id_process_step_id_fkey"
      columns: ["organization_id","process_step_id"]
isOneToOne: false
      referencedRelation: "process_steps"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"service_packages": {
                  Row: {
                    "active": boolean,"base_price": number | null,"code": string,"created_at": string,"currency": string,"default_duration_days": number,"deliverable_templates": NonNullable<Json>,"description": string | null,"id": string,"includes_audit": boolean,"name": string,"name_en": string | null,"organization_id": string,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"base_price"?: number | null,"code": string,"created_at"?: string,"currency"?: string,"default_duration_days"?: number,"deliverable_templates"?: NonNullable<Json>,"description"?: string | null,"id"?: string,"includes_audit"?: boolean,"name": string,"name_en"?: string | null,"organization_id": string,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"base_price"?: number | null,"code"?: string,"created_at"?: string,"currency"?: string,"default_duration_days"?: number,"deliverable_templates"?: NonNullable<Json>,"description"?: string | null,"id"?: string,"includes_audit"?: boolean,"name"?: string,"name_en"?: string | null,"organization_id"?: string,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_packages_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "address": string | null,"archived_at": string | null,"category": string | null,"code": string,"contact_name": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"email": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"payment_terms_days": number,"phone": string | null,"resource_id": string | null,"tax_code": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"archived_at"?: string | null,"category"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"payment_terms_days"?: number,"phone"?: string | null,"resource_id"?: string | null,"tax_code"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"archived_at"?: string | null,"category"?: string | null,"code"?: string,"contact_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"payment_terms_days"?: number,"phone"?: string | null,"resource_id"?: string | null,"tax_code"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suppliers_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suppliers_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "suppliers_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_employee_id": string | null,"assignee_user_id": string | null,"code": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"description": string | null,"due_date": string | null,"finding_id": string | null,"id": string,"organization_id": string,"priority": number,"project_id": string,"recommendation_id": string | null,"stage": string,"status": string,"title": string,"updated_at": string,"visible_to_client": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_employee_id"?: string | null,"assignee_user_id"?: string | null,"code"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"finding_id"?: string | null,"id"?: string,"organization_id": string,"priority"?: number,"project_id": string,"recommendation_id"?: string | null,"stage"?: string,"status"?: string,"title": string,"updated_at"?: string,"visible_to_client"?: boolean
                  }
                  Update: {
                    "assignee_employee_id"?: string | null,"assignee_user_id"?: string | null,"code"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"due_date"?: string | null,"finding_id"?: string | null,"id"?: string,"organization_id"?: string,"priority"?: number,"project_id"?: string,"recommendation_id"?: string | null,"stage"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"visible_to_client"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_organization_id_assignee_employee_id_fkey"
      columns: ["organization_id","assignee_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "tasks_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "tasks_organization_id_finding_id_fkey"
      columns: ["organization_id","finding_id"]
isOneToOne: false
      referencedRelation: "v_finding_chain"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "tasks_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_organization_id_project_id_fkey"
      columns: ["organization_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "tasks_organization_id_recommendation_id_fkey"
      columns: ["organization_id","recommendation_id"]
isOneToOne: false
      referencedRelation: "recommendations"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"transaction_lines": {
                  Row: {
                    "amount": number | null,"cost_amount": number | null,"created_at": string,"id": string,"organization_id": string,"product_id": string,"quantity": number,"transaction_id": string,"unit_cost": number | null,"unit_price": number,"updated_at": string,"warehouse_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: never,"cost_amount"?: never,"created_at"?: string,"id"?: string,"organization_id": string,"product_id": string,"quantity": number,"transaction_id": string,"unit_cost"?: number | null,"unit_price": number,"updated_at"?: string,"warehouse_id": string
                  }
                  Update: {
                    "amount"?: never,"cost_amount"?: never,"created_at"?: string,"id"?: string,"organization_id"?: string,"product_id"?: string,"quantity"?: number,"transaction_id"?: string,"unit_cost"?: number | null,"unit_price"?: number,"updated_at"?: string,"warehouse_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_lines_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transaction_lines_organization_id_product_id_fkey"
      columns: ["organization_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "transaction_lines_organization_id_transaction_id_fkey"
      columns: ["organization_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "transaction_lines_organization_id_warehouse_id_fkey"
      columns: ["organization_id","warehouse_id"]
isOneToOne: false
      referencedRelation: "warehouses"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "basis": string,"code": string,"cost_amount": number,"created_at": string,"created_by": string | null,"currency": string,"customer_id": string | null,"data_origin": string,"department_id": string | null,"document_date": string,"document_id": string | null,"due_date": string | null,"external_ref": string | null,"id": string,"notes": string | null,"organization_id": string,"settled_date": string | null,"status": string,"supplier_id": string | null,"total_amount": number,"txn_type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "basis"?: string,"code"?: string,"cost_amount"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id"?: string | null,"data_origin"?: string,"department_id"?: string | null,"document_date": string,"document_id"?: string | null,"due_date"?: string | null,"external_ref"?: string | null,"id"?: string,"notes"?: string | null,"organization_id": string,"settled_date"?: string | null,"status"?: string,"supplier_id"?: string | null,"total_amount"?: number,"txn_type": string,"updated_at"?: string
                  }
                  Update: {
                    "basis"?: string,"code"?: string,"cost_amount"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id"?: string | null,"data_origin"?: string,"department_id"?: string | null,"document_date"?: string,"document_id"?: string | null,"due_date"?: string | null,"external_ref"?: string | null,"id"?: string,"notes"?: string | null,"organization_id"?: string,"settled_date"?: string | null,"status"?: string,"supplier_id"?: string | null,"total_amount"?: number,"txn_type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_organization_id_customer_id_fkey"
      columns: ["organization_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "transactions_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "transactions_organization_id_document_id_fkey"
      columns: ["organization_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "transactions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_organization_id_supplier_id_fkey"
      columns: ["organization_id","supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"warehouses": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"id": string,"location": string | null,"name": string,"organization_id": string,"resource_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"id"?: string,"location"?: string | null,"name": string,"organization_id": string,"resource_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"id"?: string,"location"?: string | null,"name"?: string,"organization_id"?: string,"resource_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "warehouses_organization_id_department_id_fkey"
      columns: ["organization_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "warehouses_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "warehouses_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "warehouses_organization_id_resource_id_fkey"
      columns: ["organization_id","resource_id"]
isOneToOne: false
      referencedRelation: "v_resource_risk"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                }
          }
          Views: {
            "v_finding_chain": {
                  Row: {
                    "evidence_count": number | null,"id": string,"organization_id": string,"recommendation_count": number | null,"verified_evidence_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "findings_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"v_inventory_position": {
                  Row: {
                    "last_in": string | null,"last_out": string | null,"on_hand": number | null,"organization_id": string,"product_id": string,"value": number | null,"warehouse_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_product_id_fkey"
      columns: ["organization_id","product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["organization_id","id"]
    },{
      foreignKeyName: "inventory_movements_organization_id_warehouse_id_fkey"
      columns: ["organization_id","warehouse_id"]
isOneToOne: false
      referencedRelation: "warehouses"
      referencedColumns: ["organization_id","id"]
    }
                  ]
                },"v_resource_risk": {
                  Row: {
                    "dependents": number | null,"exposure_score": number | null,"id": string,"max_open_severity": number | null,"open_findings": number | null,"organization_id": string,"single_point_dependents": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "resources_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_deliverable":
{ Args: { "p_deliverable": string }; Returns: undefined
                           },
"accept_invitation":
{ Args: { "p_invitation": string }; Returns: string
                           },
"ai_candidates":
{ Args: { "p_analysis": string,"p_org": string,"p_project"?: string }; Returns: {
              "body": string,"claims": Json,"confidence": number,"fingerprint": string,"proposal": Json,"severity": number,"title": string
            }[]
                           },
"assign_consultant":
{ Args: { "p_project": string,"p_user": string }; Returns: undefined
                           },
"concentration":
{ Args: { "p_days"?: number,"p_org": string }; Returns: {
              "amount": number,"code": string,"kind": string,"name": string,"party_id": string,"resource_id": string,"scope": string,"scope_share_of_total": number,"scope_total": number,"share": number
            }[]
                           },
"convert_lead":
{ Args: { "p_lead": string,"p_owner_email"?: string }; Returns: string
                           },
"create_finding_from_bottleneck":
{ Args: { "p_bottleneck": string,"p_org": string }; Returns: string
                           },
"create_finding_from_signal":
{ Args: { "p_org": string,"p_signal_key": string }; Returns: string
                           },
"create_organization":
{ Args: { "p_employee_count_range"?: string,"p_industry"?: string,"p_is_demo"?: boolean,"p_kind"?: string,"p_name": string }; Returns: {
              "address": string | null,
"archived_at": string | null,
"created_at": string,
"created_by": string | null,
"default_currency": string,
"description": string | null,
"employee_count_range": string | null,
"id": string,
"industry": string | null,
"is_demo": boolean,
"kind": string,
"locale": string,
"name": string,
"slug": string,
"tax_code": string | null,
"timezone": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "organizations"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_project":
{ Args: { "p_budget"?: number,"p_client": string,"p_end"?: string,"p_name": string,"p_objectives"?: string,"p_package": string,"p_scope"?: string,"p_start"?: string }; Returns: string
                           },
"customer_margin":
{ Args: { "p_from": string,"p_org": string,"p_to"?: string }; Returns: {
              "code": string,"cost": number,"customer_id": string,"margin": number,"margin_pct": number,"name": string,"revenue": number,"sales_count": number
            }[]
                           },
"dashboard_summary":
{ Args: { "p_org": string }; Returns: Json
                           },
"economic_signals":
{ Args: { "p_org": string }; Returns: {
              "amount": number,"basis": string,"data_ref": Json,"detail": string,"finding_id": string,"kind": string,"principle": number,"resource_id": string,"severity": number,"signal_key": string,"title": string
            }[]
                           },
"generate_report":
{ Args: { "p_project": string,"p_summary"?: string }; Returns: string
                           },
"handover_project":
{ Args: { "p_note": string,"p_project": string }; Returns: number
                           },
"inventory_aging":
{ Args: { "p_as_of"?: string,"p_org": string }; Returns: {
              "age_days": number,"product_id": string,"quantity": number,"receipt_date": string,"value": number,"warehouse_id": string
            }[]
                           },
"invite_client_owner":
{ Args: { "p_client": string,"p_email": string }; Returns: undefined
                           },
"monthly_flows":
{ Args: { "p_months"?: number,"p_org": string }; Returns: {
              "cogs": number,"gross_margin": number,"month": string,"purchase_count": number,"purchases": number,"purchases_estimate": number,"revenue": number,"revenue_estimate": number,"sales_count": number
            }[]
                           },
"product_margin":
{ Args: { "p_from": string,"p_org": string,"p_to"?: string }; Returns: {
              "category": string,"code": string,"cost": number,"last_sale": string,"margin": number,"margin_pct": number,"name": string,"product_id": string,"qty_sold": number,"revenue": number,"unit": string
            }[]
                           },
"publish_report":
{ Args: { "p_report": string }; Returns: undefined
                           },
"purchase_prices":
{ Args: { "p_months"?: number,"p_org": string }; Returns: {
              "avg_price": number,"month": string,"product_id": string,"purchases": number,"quantity": number
            }[]
                           },
"receivables":
{ Args: { "p_as_of"?: string,"p_org": string }; Returns: {
              "code": string,"credit_limit": number,"credit_terms_days": number,"customer_id": string,"max_days_overdue": number,"name": string,"not_due": number,"open_invoices": number,"outstanding": number,"overdue_1_30": number,"overdue_31_60": number,"overdue_61_90": number,"overdue_90_plus": number
            }[]
                           },
"record_ai_suggestion":
{ Args: { "p": Json,"p_run": string }; Returns: string
                           },
"register_employee_as_resource":
{ Args: { "p_employee": string }; Returns: string
                           },
"remove_consultant":
{ Args: { "p_project": string,"p_user": string }; Returns: undefined
                           },
"review_ai_suggestion":
{ Args: { "p_accept": boolean,"p_id": string,"p_note"?: string }; Returns: string
                           },
"save_decision":
{ Args: { "p": Json,"p_evidence_ids"?: (string)[],"p_id": string,"p_org": string,"p_recommendation_ids"?: (string)[] }; Returns: string
                           },
"save_evidence":
{ Args: { "p": Json,"p_finding_ids"?: (string)[],"p_id": string,"p_org": string,"p_resource_ids"?: (string)[] }; Returns: string
                           },
"save_finding":
{ Args: { "p": Json,"p_evidence_ids"?: (string)[],"p_id": string,"p_org": string,"p_resource_ids"?: (string)[] }; Returns: string
                           },
"save_recommendation":
{ Args: { "p": Json,"p_finding_ids": (string)[],"p_id": string,"p_org": string }; Returns: string
                           },
"save_transaction":
{ Args: { "p": Json,"p_id": string,"p_lines": Json,"p_org": string }; Returns: string
                           },
"set_diagnostic_edit":
{ Args: { "p_allow": boolean,"p_org": string,"p_user": string }; Returns: undefined
                           },
"working_capital":
{ Args: { "p_as_of"?: string,"p_days"?: number,"p_org": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
