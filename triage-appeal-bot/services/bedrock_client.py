"""Bedrock Converse API call with forced tool use.

We force the model into the submit_appeal_decision tool so the response
shape is strict and machine-parseable rather than free-form text.
"""
import json

from models.decision import AIRecommendation


_TOOL_DEFINITION = {
    "toolSpec": {
        "name": "submit_appeal_decision",
        "description": (
            "Submit the final adjudication decision for the appeal case "
            "currently under review. Use this tool exactly once with all "
            "fields populated."
        ),
        "inputSchema": {
            "json": {
                "type": "object",
                "properties": {
                    "recommendation": {
                        "type": "string",
                        "enum": ["approve", "reject", "partial"],
                        "description": (
                            "approve = grant the requested amount in full; "
                            "reject = grant nothing; "
                            "partial = grant a reduced amount."
                        ),
                    },
                    "allocated_amount": {
                        "type": "number",
                        "minimum": 0,
                        "description": (
                            "Recommended number of resource units to allocate. "
                            "Must be 0 if recommendation is 'reject'. Must not "
                            "exceed total_available_stock."
                        ),
                    },
                    "summary": {
                        "type": "string",
                        "description": (
                            "A 2-sentence plain-language summary of the whole "
                            "decision: who is appealing, what they requested, "
                            "and the outcome. As concise as possible."
                        ),
                    },
                    "reasoning": {
                        "type": "string",
                        "description": (
                            "Concise rationale for the decision. Cite the "
                            "specific policy sections that drove the outcome "
                            "and the key evidence considered. Include the "
                            "confidence level (high | medium | low) and the "
                            "main factor driving it. Keep it tight."
                        ),
                    },
                    "confidence": {
                        "type": "number",
                        "minimum": 0,
                        "maximum": 1,
                        "description": (
                            "Numeric confidence in the decision (0-1). Lower "
                            "for edge cases, weak documentation, conflicting "
                            "evidence, or ambiguous policy fits. Must agree "
                            "with the qualitative confidence stated in the "
                            "reasoning."
                        ),
                    },
                    "escalate": {
                        "type": "boolean",
                        "description": (
                            "true if this case should be escalated to upper "
                            "management for human review (e.g. conflicting "
                            "information, borderline eligibility, low "
                            "confidence); false otherwise."
                        ),
                    },
                    "escalate_reason": {
                        "type": "string",
                        "description": (
                            "One sentence stating why the case is being "
                            "escalated. Empty string if escalate is false."
                        ),
                    },
                },
                "required": [
                    "recommendation",
                    "allocated_amount",
                    "summary",
                    "reasoning",
                    "confidence",
                    "escalate",
                    "escalate_reason",
                ],
            },
        },
    },
}


class BedrockResponseError(Exception):
    pass


def call_bedrock_with_tool_use(
    bedrock_client,
    model_id: str,
    system_prompt: str,
    user_message: str,
) -> AIRecommendation:
    response = bedrock_client.converse(
        modelId=model_id,
        system=[{"text": system_prompt}],
        messages=[{"role": "user", "content": [{"text": user_message}]}],
        toolConfig={
            "tools": [_TOOL_DEFINITION],
            "toolChoice": {"tool": {"name": "submit_appeal_decision"}},
        },
        inferenceConfig={"maxTokens": 4096, "temperature": 0.0},
    )

    output_msg = response.get("output", {}).get("message", {})
    for block in output_msg.get("content", []):
        if "toolUse" in block and block["toolUse"].get("name") == "submit_appeal_decision":
            return AIRecommendation(**block["toolUse"]["input"])

    print("Bedrock did not return the expected tool use. Raw response:")
    print(json.dumps(response, default=str, indent=2))
    raise BedrockResponseError(
        "Bedrock response missing 'submit_appeal_decision' tool use"
    )
