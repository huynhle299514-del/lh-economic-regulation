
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
            "audit_logs": {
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
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"decided_by": string | null,"decision_date": string | null,"decision_owner_employee_id": string | null,"description": string,"expected_impact": string | null,"id": string,"organization_id": string,"review_date": string | null,"risk": string | null,"status": string,"status_changed_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decided_by"?: string | null,"decision_date"?: string | null,"decision_owner_employee_id"?: string | null,"description": string,"expected_impact"?: string | null,"id"?: string,"organization_id": string,"review_date"?: string | null,"risk"?: string | null,"status"?: string,"status_changed_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decided_by"?: string | null,"decision_date"?: string | null,"decision_owner_employee_id"?: string | null,"description"?: string,"expected_impact"?: string | null,"id"?: string,"organization_id"?: string,"review_date"?: string | null,"risk"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string,"updated_at"?: string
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
                    "archived_at": string | null,"code": string,"content_hash": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"doc_type": string,"document_date": string | null,"external_url": string | null,"file_name": string | null,"id": string,"last_reviewed_at": string | null,"mime_type": string | null,"organization_id": string,"owner_employee_id": string | null,"resource_id": string | null,"size_bytes": number | null,"source_system": string | null,"storage_path": string | null,"title": string,"updated_at": string,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"content_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"doc_type"?: string,"document_date"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"last_reviewed_at"?: string | null,"mime_type"?: string | null,"organization_id": string,"owner_employee_id"?: string | null,"resource_id"?: string | null,"size_bytes"?: number | null,"source_system"?: string | null,"storage_path"?: string | null,"title": string,"updated_at"?: string,"valid_until"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"content_hash"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"doc_type"?: string,"document_date"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"last_reviewed_at"?: string | null,"mime_type"?: string | null,"organization_id"?: string,"owner_employee_id"?: string | null,"resource_id"?: string | null,"size_bytes"?: number | null,"source_system"?: string | null,"storage_path"?: string | null,"title"?: string,"updated_at"?: string,"valid_until"?: string | null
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
                    "archived_at": string | null,"basis": string,"code": string,"collected_at": string,"collected_by_employee_id": string | null,"created_at": string,"created_by": string | null,"data_origin": string,"data_ref": Json | null,"description": string | null,"document_id": string | null,"id": string,"knowledge_record_id": string | null,"meeting_id": string | null,"organization_id": string,"source_description": string,"source_type": string,"title": string,"updated_at": string,"verification_note": string | null,"verification_status": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"basis"?: string,"code"?: string,"collected_at"?: string,"collected_by_employee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"data_ref"?: Json | null,"description"?: string | null,"document_id"?: string | null,"id"?: string,"knowledge_record_id"?: string | null,"meeting_id"?: string | null,"organization_id": string,"source_description": string,"source_type": string,"title": string,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"basis"?: string,"code"?: string,"collected_at"?: string,"collected_by_employee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"data_ref"?: Json | null,"description"?: string | null,"document_id"?: string | null,"id"?: string,"knowledge_record_id"?: string | null,"meeting_id"?: string | null,"organization_id"?: string,"source_description"?: string,"source_type"?: string,"title"?: string,"updated_at"?: string,"verification_note"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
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
                    "archived_at": string | null,"assertion_type": string,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"department_id": string | null,"description": string | null,"estimated_impact": string | null,"id": string,"impact_amount": number | null,"impact_basis": string | null,"kind": string,"location": string | null,"organization_id": string,"principle": number | null,"responsible_employee_id": string | null,"severity": number,"status": string,"status_changed_at": string,"status_note": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"assertion_type"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"estimated_impact"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"kind"?: string,"location"?: string | null,"organization_id": string,"principle"?: number | null,"responsible_employee_id"?: string | null,"severity"?: number,"status"?: string,"status_changed_at"?: string,"status_note"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"assertion_type"?: string,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"department_id"?: string | null,"description"?: string | null,"estimated_impact"?: string | null,"id"?: string,"impact_amount"?: number | null,"impact_basis"?: string | null,"kind"?: string,"location"?: string | null,"organization_id"?: string,"principle"?: number | null,"responsible_employee_id"?: string | null,"severity"?: number,"status"?: string,"status_changed_at"?: string,"status_note"?: string | null,"title"?: string,"updated_at"?: string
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
                    "actual_outcome": string | null,"actual_value": number | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"decision_id": string,"expected_outcome": string,"expected_value": number | null,"id": string,"lessons_learned": string | null,"measured_at": string | null,"metric_name": string | null,"organization_id": string,"unit": string | null,"updated_at": string,"variance": number | null,"verification_status": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_outcome"?: string | null,"actual_value"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decision_id": string,"expected_outcome": string,"expected_value"?: number | null,"id"?: string,"lessons_learned"?: string | null,"measured_at"?: string | null,"metric_name"?: string | null,"organization_id": string,"unit"?: string | null,"updated_at"?: string,"variance"?: never,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "actual_outcome"?: string | null,"actual_value"?: number | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"decision_id"?: string,"expected_outcome"?: string,"expected_value"?: number | null,"id"?: string,"lessons_learned"?: string | null,"measured_at"?: string | null,"metric_name"?: string | null,"organization_id"?: string,"unit"?: string | null,"updated_at"?: string,"variance"?: never,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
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
                    "archived_at": string | null,"code": string,"created_at": string,"created_by": string | null,"data_origin": string,"description": string,"due_date": string | null,"effort": string | null,"expected_benefit": string | null,"id": string,"organization_id": string,"priority": number,"rationale": string | null,"responsible_employee_id": string | null,"status": string,"status_changed_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description": string,"due_date"?: string | null,"effort"?: string | null,"expected_benefit"?: string | null,"id"?: string,"organization_id": string,"priority"?: number,"rationale"?: string | null,"responsible_employee_id"?: string | null,"status"?: string,"status_changed_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"data_origin"?: string,"description"?: string,"due_date"?: string | null,"effort"?: string | null,"expected_benefit"?: string | null,"id"?: string,"organization_id"?: string,"priority"?: number,"rationale"?: string | null,"responsible_employee_id"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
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
            "accept_invitation":
{ Args: { "p_invitation": string }; Returns: string
                           },
"create_organization":
{ Args: { "p_employee_count_range"?: string,"p_industry"?: string,"p_is_demo"?: boolean,"p_name": string }; Returns: {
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
"dashboard_summary":
{ Args: { "p_org": string }; Returns: Json
                           },
"register_employee_as_resource":
{ Args: { "p_employee": string }; Returns: string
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
